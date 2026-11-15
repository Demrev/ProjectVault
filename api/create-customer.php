<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
$c=require __DIR__.'/config.local.php';
$email=readline('Customer email: ');$name=readline('Customer name: ');$password=readline('Password (visible in terminal, minimum 12 characters): ');
if(!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($password)<12)exit("Invalid email or short password.\n");
$db=new PDO('mysql:host='.$c['host'].';dbname='.$c['database'].';charset=utf8mb4',$c['user'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
$algorithm=defined('PASSWORD_ARGON2ID')?PASSWORD_ARGON2ID:PASSWORD_BCRYPT;
$q=$db->prepare("INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'customer')");$q->execute([$name,$email,password_hash($password,$algorithm)]);echo "Customer account created.\n";
