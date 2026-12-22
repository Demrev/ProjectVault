<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
$c=require __DIR__.'/../api/config.local.php';$db=new PDO('mysql:host='.$c['host'].';dbname='.$c['database'].';charset=utf8mb4',$c['user'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
$tag=bin2hex(random_bytes(6));$password=bin2hex(random_bytes(16));$users=[];$items=[];$name='Request check '.$tag;
function requestTest($action,$body=null,$cookie=''){$options=['method'=>$body===null?'GET':'POST','ignore_errors'=>true,'timeout'=>10,'header'=>"Content-Type: application/json\r\nCookie: $cookie\r\n"];if($body!==null)$options['content']=json_encode($body);$result=file_get_contents('http://localhost/ProjectVault/api/index.php?action='.$action,false,stream_context_create(['http'=>$options]));$headers=$http_response_header??[];preg_match('/\s(\d{3})\s/',$headers[0]??'',$m);foreach($headers as $h)if(preg_match('/^Set-Cookie: (PHPSESSID=[^;]+)/i',$h,$cookieMatch))$cookie=$cookieMatch[1];return [(int)($m[1]??0),json_decode($result?:'null',true),$cookie];}
function requestCheck($condition,$message){if(!$condition)throw new RuntimeException($message);echo "PASS: $message\n";}
try{
 foreach(['admin','customer','customer'] as $i=>$role){$q=$db->prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)');$q->execute(['Request test '.$i,"request-$tag-$i@example.invalid",password_hash($password,PASSWORD_DEFAULT),$role]);$users[]=(int)$db->lastInsertId();}
 $q=$db->prepare("INSERT INTO equipment (name,description,category,rate,status,image) VALUES (?,'Test fixture','Cameras',85,'Available','')");$q->execute([$name]);$items[]=(int)$db->lastInsertId();
 [,, $admin]=requestTest('login-admin',['email'=>"request-$tag-0@example.invalid",'password'=>$password]);
 [,, $first]=requestTest('login-customer',['email'=>"request-$tag-1@example.invalid",'password'=>$password]);
 [,, $second]=requestTest('login-customer',['email'=>"request-$tag-2@example.invalid",'password'=>$password]);
 $today=new DateTimeImmutable('today',new DateTimeZone('Asia/Shanghai'));$start=$today->modify('+5 days')->format('Y-m-d');$end=$today->modify('+7 days')->format('Y-m-d');
 $input=['equipment_id'=>$items[0],'start'=>$start,'end'=>$end,'note'=>'Independent film project','customer_user_id'=>$users[2],'total'=>1,'status'=>'Approved'];
 [$status]=requestTest('customer-workspace');requestCheck($status===401,'Catalog requires a signed-in account');
 [$status]=requestTest('customer-workspace',null,$admin);requestCheck($status===403,'Customer catalog endpoint rejects admin account');
 [$status,$workspace]=requestTest('customer-workspace',null,$first);requestCheck($status===200&&count(array_filter($workspace['equipment'],fn($e)=>(int)$e['id']===$items[0]))===1,'Customer sees database equipment catalog');
 [$status]=requestTest('request-rental',array_merge($input,['start'=>'2026-02-30']),$first);requestCheck($status===422,'Invalid calendar date rejected');
 [$status]=requestTest('request-rental',array_merge($input,['start'=>$today->modify('-1 day')->format('Y-m-d')]),$first);requestCheck($status===422,'Past pickup date rejected');
 [$status]=requestTest('request-rental',array_merge($input,['end'=>$start]),$first);requestCheck($status===422,'Zero-duration request rejected');
 [$status]=requestTest('request-rental',$input,$admin);requestCheck($status===403,'Only customers can send rental requests');
 [$status,$request]=requestTest('request-rental',$input,$first);requestCheck($status===201&&$request['status']==='Pending'&&$request['total']==0,'Customer request uses no fee and stays pending despite submitted status');
 [$status]=requestTest('request-rental',$input,$first);requestCheck($status===409,'Duplicate pending request rejected');
 [$status,$workspace]=requestTest('customer-workspace',null,$first);$own=array_values(array_filter($workspace['requests'],fn($r)=>$r['id']===$request['id']));requestCheck(count($own)===1&&(int)$own[0]['customer_user_id']===$users[1],'Request belongs to signed-in customer, ignoring submitted owner');
 requestCheck(count(array_filter($workspace['rentals'],fn($r)=>$r['equipment']===$name))===0,'Pending request does not create or reserve a rental');
 [$status,$otherWorkspace]=requestTest('customer-workspace',null,$second);requestCheck(count(array_filter($otherWorkspace['requests'],fn($r)=>$r['id']===$request['id']))===0,'Another customer cannot see private request');
 [$status,$competing]=requestTest('request-rental',$input,$second);requestCheck($status===201,'Another customer can submit competing pending request');
 [$status]=requestTest('delete-equipment',['id'=>$items[0]],$admin);requestCheck($status===409,'Equipment with requests cannot be deleted');
 [$status,$dashboard]=requestTest('dashboard',null,$admin);requestCheck(count(array_filter($dashboard['requests'],fn($r)=>$r['id']===$request['id']))===1,'Pending request appears in admin dashboard');
 [$status]=requestTest('review-request',['id'=>$request['id'],'decision'=>'Approved'],$first);requestCheck($status===403,'Customer cannot approve requests');
 $q=$db->prepare('UPDATE equipment SET rate=999 WHERE id=?');$q->execute([$items[0]]);
 [$status,$approved]=requestTest('review-request',['id'=>$request['id'],'decision'=>'Approved','review_note'=>'Collect at the front desk'],$admin);requestCheck($status===200&&!empty($approved['rental_id']),'Admin approves request and creates linked rental');
 [$status]=requestTest('review-request',['id'=>$request['id'],'decision'=>'Approved'],$admin);requestCheck($status===409,'Repeated approval cannot create duplicate rental');
 [$status,$workspace]=requestTest('customer-workspace',null,$first);$rental=array_values(array_filter($workspace['rentals'],fn($r)=>$r['id']===$approved['rental_id']));requestCheck(count($rental)===1&&(float)$rental[0]['total']===0.0,'Customer receives approved rental without a fee');
 $approvedRequest=array_values(array_filter($workspace['requests'],fn($r)=>$r['id']===$request['id']));requestCheck($approvedRequest[0]['status']==='Approved'&&$approvedRequest[0]['review_note']==='Collect at the front desk','Customer sees approval and team response');
 [$status]=requestTest('review-request',['id'=>$competing['id'],'decision'=>'Approved'],$admin);requestCheck($status===409,'Approval rechecks availability and rejects conflicting request');
 [$status]=requestTest('request-rental',array_merge($input,['note'=>'New conflicting request']),$first);requestCheck($status===409,'New requests cannot overlap confirmed bookings');
 [$status,$declined]=requestTest('review-request',['id'=>$competing['id'],'decision'=>'Declined','review_note'=>'Equipment booked for these dates'],$admin);requestCheck($status===200&&$declined['rental_id']===null,'Admin can decline without creating a rental');
 [$status,$workspace]=requestTest('customer-workspace',null,$second);$declinedRequest=array_values(array_filter($workspace['requests'],fn($r)=>$r['id']===$competing['id']));requestCheck($declinedRequest[0]['status']==='Declined'&&count(array_filter($workspace['rentals'],fn($r)=>$r['equipment']===$name))===0,'Declined customer sees decision and receives no rental');
 $catalogItem=array_values(array_filter($workspace['equipment'],fn($e)=>(int)$e['id']===$items[0]));requestCheck($catalogItem[0]['booked_dates']===[['start'=>$start,'end'=>$end]],'Catalog exposes booked dates without other customer identities');
 $asset=['name'=>'Microscope','category'=>'Science & Laboratory','asset_id'=>'PV-LAB-'.$tag,'serial_number'=>'Private test serial','storage_location'=>'Lab 1'];
 [$status,$lab]=requestTest('equipment',$asset,$admin);
 if(isset($lab['id']))$items[]=$lab['id'];
 requestCheck($status===201&&$lab['storage_location']==='Lab 1','School asset registration');
 [$status]=requestTest('equipment',$asset,$admin);requestCheck($status===409,'Asset identifiers must be unique');
 $asset['id']=$lab['id'];$asset['service_state']='Damaged';
 [$status]=requestTest('update-asset',$asset,$first);requestCheck($status===403,'Borrower cannot change service status');
 [$status]=requestTest('update-asset',$asset,$admin);requestCheck($status===200,'Staff can mark equipment damaged');
 $class=['equipment_id'=>$lab['id'],'start'=>$start,'end'=>$start];
 [$status]=requestTest('request-rental',$class,$first);requestCheck($status===409,'Damaged items cannot be requested');
 $asset['service_state']='Available';requestTest('update-asset',$asset,$admin);
 [$status]=requestTest('request-rental',array_merge($class,['end'=>$end]),$first);requestCheck($status===422,'Class loan cannot span days');
 [$status,$ticket]=requestTest('request-rental',$class,$first);requestCheck($status===201,'Class day request accepted');
 $decision=['id'=>$ticket['id'],'decision'=>'Approved'];
 [$status]=requestTest('review-request',$decision,$admin);requestCheck($status===422,'Class loan needs a faculty supervisor');
 [$status]=requestTest('review-request',$decision+['supervisor'=>'Faculty test'],$admin);requestCheck($status===200,'Supervised school loan approved');
 [$status]=requestTest('request-rental',$class,$second);requestCheck($status===409,'Same-day overlap rejected');
 foreach([$admin,$first,$second] as $cookie)requestTest('logout',[],$cookie);
}finally{foreach($items as $id){$q=$db->prepare('DELETE FROM rental_requests WHERE equipment_id=?');$q->execute([$id]);}$q=$db->prepare('DELETE FROM rentals WHERE equipment=?');$q->execute([$name]);if(isset($lab['name'])){$q=$db->prepare('DELETE FROM rentals WHERE equipment=?');$q->execute([$lab['name']]);}foreach($items as $id){$q=$db->prepare('DELETE FROM equipment WHERE id=?');$q->execute([$id]);}foreach($users as $id){$q=$db->prepare('DELETE FROM users WHERE id=?');$q->execute([$id]);}}
