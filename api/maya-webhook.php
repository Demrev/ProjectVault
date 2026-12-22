<?php
declare(strict_types=1);
require_once __DIR__.'/maya-client.php';

function acknowledge(int $code): never {
 if(PHP_SAPI==='cli')exit($code===200?0:($code===400?2:1));
 http_response_code($code);
 header('Content-Type: application/json');
 echo $code===200?'{"received":true}':'{"received":false}';
 exit;
}
if(PHP_SAPI!=='cli'){
 if(!in_array($_SERVER['REMOTE_ADDR']??'',['13.229.160.234','3.1.199.75'],true))acknowledge(403);
 if($_SERVER['REQUEST_METHOD']!=='POST')acknowledge(405);
}
$raw=file_get_contents(PHP_SAPI==='cli'?'php://stdin':'php://input',false,null,0,65537);
if(!$raw||strlen($raw)>65536)acknowledge(400);
$event=json_decode($raw,true);
$reference=$event['requestReferenceNumber']??null;
if(!is_string($reference)||$reference==='')acknowledge(400);
if(!preg_match('/^PV[a-f0-9]{24}$/D',$reference))acknowledge(200);
try{
 $c=require __DIR__.'/config.local.php';
 $db=new PDO('mysql:host='.$c['host'].';dbname='.$c['database'].';charset=utf8mb4',$c['user'],$c['password'],
  [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_TIMEOUT=>1]);
 $q=$db->prepare("SELECT checkout_id FROM maya_sandbox WHERE reference=? AND state='Pending'");
 $q->execute([$reference]);
 $id=$q->fetchColumn();
 if(!$id)acknowledge(200);
 // Never trust the status in the callback. Recheck the locally stored checkout with Maya.
 acknowledge(mayaReconcile($db,$id)==='Pending'?503:200);
}catch(Throwable $e){
 error_log('Maya sandbox callback verification failed. Awaiting retry.');
 acknowledge(503);
}
