<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
$c=require __DIR__.'/config.local.php';
try{
 $db=new PDO('mysql:host='.$c['host'].';dbname='.$c['database'].';charset=utf8mb4',$c['user'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
 $db->exec(file_get_contents(__DIR__.'/../database/requests.sql'));
 echo "Rental request table is ready. Existing data is preserved.\n";
}catch(Throwable $e){fwrite(STDERR,"Rental request migration failed. Check database configuration.\n");exit(1);}
