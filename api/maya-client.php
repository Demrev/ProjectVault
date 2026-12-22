<?php
function mayaEnvironment(): array {
 $file=dirname(__DIR__).'/.env';
 return is_file($file)?(@parse_ini_file($file,false,INI_SCANNER_RAW)?:[]):[];
}

function mayaReturnUrl(string $origin): string {
 $base=getenv('MAYA_SANDBOX_RETURN_URL');
 // Keep local development sessions on the same hostname and port.
 if(!$base&&preg_match('~^https?://(?:localhost|127\.0\.0\.1)(?::[0-9]+)?$~D',$origin))
  return $origin.'/ProjectVault/dist/';
 $base=$base?:(mayaEnvironment()['MAYA_SANDBOX_RETURN_URL']??'');
 if(!filter_var($base,FILTER_VALIDATE_URL)||!preg_match('~^https?://[^/?#@]+(?:/[^?#]*)?$~D',$base))
  throw new RuntimeException('Invalid Maya return URL');
 return $base;
}

function mayaConfig(): array {
 $env=mayaEnvironment();
 $base=rtrim(getenv('MAYA_BASE_URL')?:($env['MAYA_BASE_URL']??'https://pg-sandbox.paymaya.com'),'/');
 $override=getenv('MAYA_PUBLIC_KEY')?:getenv('MAYA_SANDBOX_PUBLIC_KEY');
 $public=$override?:($env['MAYA_PUBLIC_KEY']??'');
 $secret=getenv('MAYA_SECRET_KEY')?:($override?'':($env['MAYA_SECRET_KEY']??''));
 if($base!=='https://pg-sandbox.paymaya.com'||!str_starts_with($public,'pk-')||($secret!==''&&!str_starts_with($secret,'sk-')))
  throw new RuntimeException('Invalid Maya sandbox configuration');
 return [$base,$public,$secret];
}

function mayaRequest(string $path,?array $payload=null,int $timeout=15,bool $private=false): array {
 [$base,$public,$secret]=mayaConfig();
 $key=$private?$secret:$public;
 $ch=curl_init($base.'/'.$path);
 curl_setopt_array($ch,[CURLOPT_USERPWD=>$key.':',CURLOPT_RETURNTRANSFER=>true,
  CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>$timeout,CURLOPT_HTTPHEADER=>['Content-Type: application/json']]);
 if($payload!==null)curl_setopt($ch,CURLOPT_POSTFIELDS,json_encode($payload));
 $result=json_decode((string)curl_exec($ch),true);
 $code=curl_getinfo($ch,CURLINFO_RESPONSE_CODE);
 if($code<200||$code>=300||!is_array($result))throw new RuntimeException('Maya Sandbox unavailable');
 return $result;
}

function mayaReconcile(PDO $db,string $id): string {
 $private=mayaConfig()[2]!=='';
 $result=mayaRequest('payments/v1/payments/'.$id.($private?'':'/status'),null,3,$private);
 if(($result['id']??null)!==$id)throw new RuntimeException('Mismatched checkout');
 if($private){
  $q=$db->prepare('SELECT reference,amount FROM maya_sandbox WHERE checkout_id=?');
  $q->execute([$id]);
  $checkout=$q->fetch(PDO::FETCH_ASSOC);
  if(!$checkout||($result['requestReferenceNumber']??null)!==$checkout['reference']||
     ($result['currency']??null)!=='PHP'||!is_numeric($result['amount']??null)||
     round($result['amount']*100)!==round($checkout['amount']*100)||
     (($result['status']??null)==='PAYMENT_SUCCESS'&&($result['isPaid']??false)!==true))
   throw new RuntimeException('Payment details do not match this checkout');
 }
 $state=match($result['status']??''){
  'PAYMENT_SUCCESS'=>'Success','PAYMENT_FAILED'=>'Failed','PAYMENT_CANCELLED','PAYMENT_CANCELED'=>'Cancelled',
  'PAYMENT_EXPIRED'=>'Expired',default=>'Pending'
 };
 if($state!=='Pending'){
  $q=$db->prepare("UPDATE maya_sandbox SET state=?,checked_at=NOW() WHERE checkout_id=? AND state='Pending'");
  $q->execute([$state,$id]);
 }
 // A simultaneous redirect or webhook may already have finalized the row.
 $q=$db->prepare('SELECT state FROM maya_sandbox WHERE checkout_id=?');
 $q->execute([$id]);
 return $q->fetchColumn();
}
