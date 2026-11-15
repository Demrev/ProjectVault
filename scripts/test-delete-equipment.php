<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
$c=require __DIR__.'/../api/config.local.php';$db=new PDO('mysql:host='.$c['host'].';dbname='.$c['database'].';charset=utf8mb4',$c['user'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
$tag=bin2hex(random_bytes(6));$password=bin2hex(random_bytes(16));$users=[];$items=[];$rid='DELETE-TEST-'.$tag;
function callDeleteTest($action,$body,$cookie=''){$options=['method'=>'POST','ignore_errors'=>true,'timeout'=>10,'header'=>"Content-Type: application/json\r\nCookie: $cookie\r\n",'content'=>json_encode($body)];$result=file_get_contents('http://localhost/ProjectVault/api/index.php?action='.$action,false,stream_context_create(['http'=>$options]));$headers=$http_response_header??[];preg_match('/\s(\d{3})\s/',$headers[0]??'',$m);foreach($headers as $h)if(preg_match('/^Set-Cookie: (PHPSESSID=[^;]+)/i',$h,$cookieMatch))$cookie=$cookieMatch[1];return [(int)($m[1]??0),json_decode($result?:'null',true),$cookie];}
function checkDelete($condition,$message){if(!$condition)throw new RuntimeException($message);echo "PASS: $message\n";}
try{
 foreach(['admin','customer'] as $role){$q=$db->prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)');$q->execute(['Deletion test',"delete-$tag-$role@example.invalid",password_hash($password,PASSWORD_DEFAULT),$role]);$users[]=$db->lastInsertId();}
 foreach(['unused','with-history'] as $kind){$q=$db->prepare("INSERT INTO equipment (name,description,category,rate,status,image) VALUES (?,'Test','Cameras',100,'Available','')");$q->execute(["Delete test $tag $kind"]);$items[]=(int)$db->lastInsertId();}
 $q=$db->prepare("INSERT INTO rentals (id,customer,initials,color,equipment,start,end,total,status) VALUES (?,'test','TT','purple',?,'2026-11-01','2026-11-02',100,'Returned')");$q->execute([$rid,"Delete test $tag with-history"]);
 [$status]=callDeleteTest('delete-equipment',['id'=>$items[0]]);checkDelete($status===401,'Anonymous deletion denied');
 [,, $customer]=callDeleteTest('login-customer',['email'=>"delete-$tag-customer@example.invalid",'password'=>$password]);
 [$status]=callDeleteTest('delete-equipment',['id'=>$items[0]],$customer);checkDelete($status===403,'Customer deletion denied');
 [,, $admin]=callDeleteTest('login-admin',['email'=>"delete-$tag-admin@example.invalid",'password'=>$password]);
 [$status]=callDeleteTest('delete-equipment',['id'=>'invalid'],$admin);checkDelete($status===422,'Invalid equipment ID rejected');
 [$status]=callDeleteTest('delete-equipment',['id'=>$items[1]],$admin);checkDelete($status===409,'Equipment with historical rentals is protected');
 [$status]=callDeleteTest('delete-equipment',['id'=>$items[0]],$admin);checkDelete($status===200,'Administrator can delete unused equipment');
 $q=$db->prepare('SELECT COUNT(*) FROM equipment WHERE id=?');$q->execute([$items[0]]);checkDelete((int)$q->fetchColumn()===0,'Deleted equipment removed from MySQL');
 [$status]=callDeleteTest('delete-equipment',['id'=>$items[0]],$admin);checkDelete($status===404,'Repeated deletion reports missing equipment');
 callDeleteTest('logout',[],$admin);callDeleteTest('logout',[],$customer);
}finally{$q=$db->prepare('DELETE FROM rentals WHERE id=?');$q->execute([$rid]);foreach($items as $id){$q=$db->prepare('DELETE FROM equipment WHERE id=?');$q->execute([$id]);}foreach($users as $id){$q=$db->prepare('DELETE FROM users WHERE id=?');$q->execute([$id]);}}
