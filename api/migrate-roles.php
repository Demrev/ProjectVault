<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
$c=require __DIR__.'/config.local.php';
try {
 $db=new PDO('mysql:host='.$c['host'].';dbname='.$c['database'].';charset=utf8mb4',$c['user'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
 if(!$db->query("SHOW COLUMNS FROM users LIKE 'role'")->fetch()){
  $db->exec("ALTER TABLE users ADD COLUMN role ENUM('admin','customer') NOT NULL DEFAULT 'admin'");
  $db->exec("ALTER TABLE users ALTER COLUMN role SET DEFAULT 'customer'");
 }
 if(!$db->query("SHOW COLUMNS FROM rentals LIKE 'customer_user_id'")->fetch())$db->exec('ALTER TABLE rentals ADD COLUMN customer_user_id INT NULL, ADD CONSTRAINT fk_rental_customer FOREIGN KEY (customer_user_id) REFERENCES users(id)');
 echo "Role migration complete. Existing accounts retain administrator access.\n";
}catch(Throwable $e){fwrite(STDERR,"Migration could not complete. Check your database setup.\n");exit(1);}
