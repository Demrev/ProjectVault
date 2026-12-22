<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
// Integration checks use temporary accounts and remove them in finally.
$c=require __DIR__.'/../api/config.local.php';
$db=new PDO('mysql:host='.$c['host'].';dbname='.$c['database'].';charset=utf8mb4',$c['user'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
$suffix=bin2hex(random_bytes(6));$password=bin2hex(random_bytes(16));$ids=[];$rentalIds=[];$equipmentIds=[];$uploadPaths=[];
function check($ok,$message){if(!$ok)throw new RuntimeException($message);echo "PASS: $message\n";}
function requestApi($action,$body=null,$cookie=''){
 $options=['method'=>$body===null?'GET':'POST','ignore_errors'=>true,'header'=>"Content-Type: application/json\r\nCookie: $cookie\r\n",'timeout'=>10];
 if($body!==null)$options['content']=json_encode($body);
 $result=file_get_contents('http://localhost/ProjectVault/api/index.php?action='.$action,false,stream_context_create(['http'=>$options]));
 $headers=$http_response_header??[];preg_match('/\s(\d{3})\s/',$headers[0]??'',$status);$session=$cookie;
 foreach($headers as $h)if(preg_match('/^Set-Cookie: (PHPSESSID=[^;]+)/i',$h,$m))$session=$m[1];
 return [(int)($status[1]??0),json_decode($result?:'null',true),$session];
}
$email="manage-$suffix@example.invalid";
$category="Test $suffix";
function verifyApi($action,$body,$cookie,$expected=200){
 [$code,$result,$session]=requestApi($action,$body,$cookie);
 check($code===$expected,"$action returned $code (expected $expected)");
 return [$result,$session];
}
try{
 $db->prepare("INSERT INTO users(name,email,password_hash,role) VALUES('Workspace tester',?,?,'admin')")->execute([$email,password_hash($password,PASSWORD_DEFAULT)]);
 $ids[]=(int)$db->lastInsertId();
 [,$admin]=verifyApi('login-admin',compact('email','password'),'');
 $form=['role'=>'customer','name'=>'Borrower test','email'=>"user-$suffix@example.invalid",'password'=>$password,'confirmation'=>$password,'enabled'=>1];
 [$result]=verifyApi('save-user',$form,$admin);
 $ids[]=$form['id']=$result['id'];
 $login=['email'=>$form['email'],'password'=>$password];
 [,$borrower]=verifyApi('login-customer',$login,'');
 [$result]=verifyApi('customer-workspace',null,$borrower);
 check(!isset($result['accounts'])&&!isset($result['activity']),'Staff data stays private');
 verifyApi('save-user',$form,$borrower,403);
 verifyApi('save-user',array_merge($form,['id'=>$ids[0]]),$admin,403);
 [,$borrower]=verifyApi('save-profile',array_merge($form,['role'=>'admin','current'=>$password]),$borrower);
 verifyApi('login-admin',$login,'',401);
 $rule=['category'=>$category,'days'=>'2','approval'=>'Admin approval'];
 verifyApi('save-category',$rule,$borrower,403);
 verifyApi('save-category',$rule,$admin);
 [$item]=verifyApi('equipment',['name'=>'Test item','category'=>$category],$admin,201);
 $equipmentIds[]=$item['id'];
 $loan=['start'=>date('Y-m-d',strtotime('+3 days')),'end'=>date('Y-m-d',strtotime('+6 days')),'equipment_id'=>$item['id']];
 verifyApi('request-rental',$loan,$borrower,422);
 verifyApi('save-category',array_merge($rule,['days'=>3,'edit'=>1]),$admin);
 [$request]=verifyApi('request-rental',$loan,$borrower,201);
 verifyApi('review-request',['id'=>$request['id'],'decision'=>'Declined'],$admin);
 $today=new DateTimeImmutable('today',new DateTimeZone('Asia/Shanghai'));
 [$issued]=verifyApi('rentals',['equipment'=>$item['name'],'customer_user_id'=>$ids[1],'start'=>$today->format('Y-m-d'),'end'=>$today->modify('+1 day')->format('Y-m-d')],$admin,201);
 $rentalIds[]=$issued['id'];
 verifyApi('return-rental',['id'=>$issued['id'],'inspection'=>'Damaged'],$admin);
 $q=$db->prepare('SELECT service_state FROM equipment WHERE id=?');$q->execute([$item['id']]);
 check($q->fetchColumn()==='Damaged','Return inspection routes equipment to maintenance');
 verifyApi('request-rental',$loan,$borrower,409);
 $form['enabled']=0;unset($form['password'],$form['confirmation']);
 verifyApi('save-user',$form,$admin);
 verifyApi('session',null,$borrower,401);
 verifyApi('login-customer',$login,'',401);
 $form['enabled']=1;$form['role']='admin';$form['password']=$form['confirmation']=bin2hex(random_bytes(16));
 verifyApi('save-user',$form,$admin);
 verifyApi('login-admin',$login,'',401);
 [,$other]=verifyApi('login-admin',['email'=>$form['email'],'password'=>$form['password']],'');
 [$result]=verifyApi('dashboard',null,$admin);
 check(in_array('Account suspended',array_column($result['activity'],'action'),true)&&!str_contains(json_encode($result),'password_hash'),'Activity log populated without password hashes');
 requestApi('logout',[],$other);requestApi('logout',[],$admin);
}finally{
 foreach($rentalIds as $id)$db->prepare('DELETE FROM rentals WHERE id=?')->execute([$id]);
 foreach($equipmentIds as $id){
  $db->prepare('DELETE FROM rental_requests WHERE equipment_id=?')->execute([$id]);
  $db->prepare('DELETE FROM equipment WHERE id=?')->execute([$id]);
 }
 $db->prepare('DELETE FROM category_rules WHERE category=?')->execute([$category]);
 foreach($ids as $id){
  $db->prepare('DELETE FROM activity_log WHERE actor_id=?')->execute([$id]);
  $db->prepare('DELETE FROM users WHERE id=?')->execute([$id]);
 }
}
