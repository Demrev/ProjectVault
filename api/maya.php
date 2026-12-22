<?php
if(!isset($actor,$db,$action)){http_response_code(404);exit;}

require_once __DIR__.'/maya-client.php';

if(!in_array($action,['maya-start','maya-check'],true))return;
if($method!=='POST')respond(['error'=>'POST required'],405);
if($actor['role']!=='customer')respond(['error'=>'Borrower access required'],403);
$uid=$actor['id'];
if($action==='maya-check'){
 $q=$db->prepare('SELECT checkout_id,state FROM maya_sandbox WHERE reference=? AND borrower=?');
 $q->execute([schoolField($_POST,'reference',26),$uid]);
 $row=$q->fetch();
 if(!$row)respond(['error'=>'Checkout not found for this account.'],404);
 $id=$row['checkout_id'];
 if($row['state']!=='Pending')respond(['state'=>$row['state']]);
 try{$state=mayaReconcile($db,$id);}
 catch(RuntimeException $e){respond(['error'=>'Unable to confirm this checkout. Try again shortly.'],502);}
 respond(['state'=>$state]);
}

try{$base=mayaReturnUrl($_SERVER['HTTP_ORIGIN']??'');}
catch(RuntimeException $e){respond(['error'=>'Configure MAYA_SANDBOX_RETURN_URL in .env for this website.'],503);}
$db->beginTransaction();
$q=$db->prepare('SELECT id,total FROM rentals WHERE id=? AND customer_user_id=? AND rental_rate>0 AND total>0 FOR UPDATE');
$q->execute([schoolField($_POST,'loan',30),$uid]);
$loan=$q->fetch();
if(!$loan)respond(['error'=>'Paid rental not found.'],404);
$q=$db->prepare("SELECT id FROM payments WHERE loan_id=? AND state!='Rejected'");
$q->execute([$loan['id']]);
if($q->fetch())respond(['error'=>'Payment already recorded or under review.'],409);
$q=$db->prepare("SELECT checkout_id,checkout_url FROM maya_sandbox WHERE loan_id=? AND borrower=? AND state='Pending' ORDER BY created_at DESC LIMIT 1");
$q->execute([$loan['id'],$uid]);
$pending=$q->fetch();
if($pending){
 $db->commit();
 respond(['checkout'=>$pending['checkout_id'],'url'=>$pending['checkout_url']]);
}
$reference='PV'.bin2hex(random_bytes(12));
$return=$base.'?maya='.$reference;
try{$result=mayaRequest('checkout/v1/checkouts',[
 'totalAmount'=>['value'=>(float)$loan['total'],'currency'=>'PHP'],
 'requestReferenceNumber'=>$reference,
 'redirectUrl'=>['success'=>$return,'failure'=>$return,'cancel'=>$return]
]);}catch(RuntimeException $e){respond(['error'=>'Maya Sandbox is unavailable. Try again later.'],502);}
$id=$result['checkoutId']??'';
$url=$result['redirectUrl']??'';
if(!preg_match('/^[a-f0-9-]{36}$/iD',$id)||parse_url($url,PHP_URL_SCHEME)!=='https'||
 !in_array(parse_url($url,PHP_URL_HOST),['payments-web-sandbox.maya.ph','payments-web-sandbox.paymaya.com'],true))
 respond(['error'=>'Unexpected Maya checkout response.'],502);
$db->prepare('INSERT INTO maya_sandbox(checkout_id,reference,loan_id,borrower,amount,checkout_url) VALUES(?,?,?,?,?,?)')
 ->execute([$id,$reference,$loan['id'],$uid,$loan['total'],$url]);
$db->commit();
$event='Maya sandbox checkout';
respond(['checkout'=>$id,'url'=>$url]);
