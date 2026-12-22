<?php
if(!isset($actor,$db,$action)){http_response_code(404);exit;}

require __DIR__.'/maya.php';

function loanPrice(array $item,array $input): string {
 $rate=(int)round((float)$item['rental_rate']*100);
 if($rate!==(int)round((float)($input['quoted_rate']??0)*100))
  respond(['error'=>'The rate changed. Reopen the form to confirm the new price.'],409);
 $days=(new DateTimeImmutable($input['start']))->diff(new DateTimeImmutable($input['end']))->days;
 $amount=$rate*max(1,$days);
 if($amount>9999999999)respond(['error'=>'Amount exceeds the supported limit'],422);
 return number_format($amount/100,2,'.','');
}

function billingData(PDO $db,array $actor): array {
 $admin=$actor['role']==='admin';
 $q=$db->prepare("SELECT p.id,p.loan_id,p.method,p.amount,p.reference_no,p.state,p.note,
 UNIX_TIMESTAMP(p.submitted_at) submitted,UNIX_TIMESTAMP(p.reviewed_at) reviewed,p.mime IS NOT NULL has_proof
 FROM payments p JOIN rentals r ON r.id=p.loan_id ".($admin?'':'WHERE r.customer_user_id=? ')."ORDER BY p.id DESC");
 $q->execute($admin?[]:[$actor['id']]);
 $sandbox=$db->prepare('SELECT reference,loan_id,amount,state,UNIX_TIMESTAMP(created_at) created,UNIX_TIMESTAMP(checked_at) checked FROM maya_sandbox '.($admin?'':'WHERE borrower=? ').'ORDER BY created_at DESC');
 $sandbox->execute($admin?[]:[$actor['id']]);
 return ['sandbox'=>$sandbox->fetchAll(),'entries'=>$q->fetchAll(),'methods'=>$db->query('SELECT method,instructions FROM payment_methods')->fetchAll(PDO::FETCH_KEY_PAIR)];
}
if($action==='payment-proof'){
 if($actor['role']!=='admin')respond(['error'=>'Staff only'],403);
 $q=$db->prepare('SELECT proof,mime FROM payments WHERE id=? AND mime IS NOT NULL');
 $q->execute([$_GET['id']??0]);$file=$q->fetch();
 if(!$file)respond(['error'=>'No proof found'],404);
 header('Content-Type: '.$file['mime']);header("Content-Security-Policy: sandbox; default-src 'none'");
 echo $file['proof'];exit;
}
if(!in_array($action,['payment-settings','submit-payment','review-payment','cash-payment'],true))return;
if($method!=='POST')respond(['error'=>'POST required'],405);
if(($action==='submit-payment')!==($actor['role']==='customer'))respond(['error'=>'Access denied'],403);
$channels=['GCash','Maya','Bank transfer'];
if($action==='payment-settings'){
 $db->beginTransaction();
 $q=$db->prepare('INSERT INTO payment_methods(method,instructions) VALUES(?,?) ON DUPLICATE KEY UPDATE instructions=VALUES(instructions)');
 foreach($channels as $channel)$q->execute([$channel,schoolField($_POST,str_replace(' ','_',$channel),400)]);
 $db->commit();respond(['success'=>true]);
}
$db->beginTransaction();
$q=$db->prepare('SELECT * FROM rentals WHERE id=? FOR UPDATE');
$q->execute([schoolField($_POST,'loan',30)]);$loan=$q->fetch();
if(!$loan||$loan['rental_rate']<=0||($actor['role']==='customer'&&$actor['id']!=$loan['customer_user_id']))respond(['error'=>'Rental not found'],404);
$q=$db->prepare("SELECT id,state FROM payments WHERE loan_id=? AND state!='Rejected' LIMIT 1 FOR UPDATE");
$q->execute([$loan['id']]);$open=$q->fetch();
if($action==='review-payment'){
 $decision=$_POST['decision']??'';
 if(!$open||$open['state']!=='Pending'||(string)$open['id']!==($_POST['payment']??''))respond(['error'=>'Payment already reviewed or unavailable'],409);
 $note=schoolField($_POST,'note',300);
 if(!in_array($decision,['Verified','Rejected'],true)||($decision==='Rejected'&&$note===''))respond(['error'=>'Include a reason when rejecting proof'],422);
 $q=$db->prepare('UPDATE payments SET state=?,reviewed_by=?,reviewed_at=NOW(),note=? WHERE id=?');
 $q->execute([$decision,$actor['id'],$note,$open['id']]);
 $id=$open['id'];$event='Payment '.$decision;
}else{
 if($open)respond(['error'=>'This rental already has a payment under review or verified'],409);
 $cash=$action==='cash-payment';
 $channel=$cash?'Cash':schoolField($_POST,'method',24);
 $proof=$mime=null;$ref='';
 if(!$cash){
  if(!in_array($channel,$channels,true))respond(['error'=>'Choose a transfer method'],422);
  $q=$db->prepare('SELECT instructions FROM payment_methods WHERE method=? FOR UPDATE');
  $q->execute([$channel]);
  if(!$q->fetchColumn())respond(['error'=>'Payment channel unavailable'],409);
  $ref=schoolField($_POST,'reference',80);
  if($ref==='')respond(['error'=>'Enter a transfer reference'],422);
  $q=$db->prepare("SELECT id FROM payments WHERE method=? AND reference_no=? AND state!='Rejected' FOR UPDATE");
  $q->execute([$channel,$ref]);
  if($q->fetch())respond(['error'=>'Reference already used'],409);
  $file=$_FILES['proof']??null;
  if(!$file||$file['error']!==UPLOAD_ERR_OK||$file['size']>2097152)respond(['error'=>'Upload a screenshot up to 2 MB'],422);
  $info=@getimagesize($file['tmp_name']);
  if(!$info||!in_array($info['mime'],['image/png','image/jpeg','image/webp'],true)||$info[0]*$info[1]>20000000)respond(['error'=>'Choose a valid PNG, JPEG or WebP image'],422);
  $mime=$info['mime'];$proof=file_get_contents($file['tmp_name']);
 }
 $q=$db->prepare('INSERT INTO payments(loan_id,method,amount,reference_no,proof,mime,state,submitted_by,reviewed_by,reviewed_at) VALUES(?,?,?,?,?,?,?,?,?,IF(?=1,NOW(),NULL))');
 $q->execute([$loan['id'],$channel,$loan['total'],$ref,$proof,$mime,$cash?'Verified':'Pending',$actor['id'],$cash?$actor['id']:null,(int)$cash]);
 $id=$db->lastInsertId();
}
$db->commit();respond(['id'=>$id]);
