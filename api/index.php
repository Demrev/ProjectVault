<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, private');
session_start(['cookie_httponly'=>true,'cookie_samesite'=>'Strict','use_strict_mode'=>true]);
function respond(mixed $data,int $status=200): never {http_response_code($status);echo json_encode($data);exit;}
if(!file_exists(__DIR__.'/config.local.php')) respond(['error'=>'Database is not configured. Follow README.md.'],503);
$config=require __DIR__.'/config.local.php';
function encryptField(string $text): string {global $config;$key=hex2bin($config['encryption_key']);if($key===false||strlen($key)!==32)throw new RuntimeException('Invalid encryption key');$iv=random_bytes(12);$cipher=openssl_encrypt($text,'aes-256-gcm',$key,OPENSSL_RAW_DATA,$iv,$tag);if($cipher===false)throw new RuntimeException('Encryption failed');return base64_encode($iv.$tag.$cipher);}
function decryptField(string $text): string {global $config;$data=base64_decode($text,true);if($data===false||strlen($data)<28)throw new RuntimeException('Invalid encrypted data');$plain=openssl_decrypt(substr($data,28),'aes-256-gcm',hex2bin($config['encryption_key']),OPENSSL_RAW_DATA,substr($data,0,12),substr($data,12,16));if($plain===false)throw new RuntimeException('Decryption failed');return $plain;}
try {
 $db=new PDO('mysql:host='.$config['host'].';dbname='.$config['database'].';charset=utf8mb4',$config['user'],$config['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]);
 $action=$_GET['action']??'dashboard';$method=$_SERVER['REQUEST_METHOD'];

 if($method==='POST'){$origin=$_SERVER['HTTP_ORIGIN']??'';if($origin!==''&&parse_url($origin,PHP_URL_HOST)!==explode(':',$_SERVER['HTTP_HOST'])[0])respond(['error'=>'Invalid origin'],403);}
 if($action==='register-customer'&&$method==='POST'){
  $input=json_decode(file_get_contents('php://input'),true);
  if(!is_array($input))respond(['error'=>'Invalid registration data'],422);
  foreach(['name','email','password','password_confirmation'] as $field)if(!isset($input[$field])||!is_string($input[$field]))respond(['error'=>'Complete all registration fields'],422);
  $name=trim($input['name']);$email=strtolower(trim($input['email']));$password=$input['password'];
  if($name===''||strlen($name)>100)respond(['error'=>'Enter a name of up to 100 bytes'],422);
  if(strlen($email)>190||!filter_var($email,FILTER_VALIDATE_EMAIL))respond(['error'=>'Enter a valid email address'],422);
  if(strlen($password)<12||strlen($password)>72)respond(['error'=>'Password must be between 12 and 72 bytes'],422);
  if($password!==$input['password_confirmation'])respond(['error'=>'Passwords do not match'],422);
  $algorithm=defined('PASSWORD_ARGON2ID')?PASSWORD_ARGON2ID:PASSWORD_BCRYPT;
  try{$q=$db->prepare("INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'customer')");$q->execute([$name,$email,password_hash($password,$algorithm)]);}
  catch(PDOException $e){if(($e->errorInfo[1]??null)===1062)respond(['error'=>'An account already uses this email. Please sign in instead.'],409);throw $e;}
  $id=(int)$db->lastInsertId();session_regenerate_id(true);$_SESSION=['user_id'=>$id];respond(['id'=>$id,'name'=>$name,'role'=>'customer'],201);
 }
 if(in_array($action,['login-admin','login-customer'],true)&&$method==='POST'){
  $input=json_decode(file_get_contents('php://input'),true)??[];$role=$action==='login-admin'?'admin':'customer';
  $q=$db->prepare('SELECT id,name,password_hash,role FROM users WHERE email=? AND role=?');$q->execute([$input['email']??'',$role]);$user=$q->fetch();
  if(!$user||!password_verify($input['password']??'',$user['password_hash']))respond(['error'=>'Invalid email or password for this portal'],401);
  session_regenerate_id(true);$_SESSION=['user_id'=>$user['id']];respond(['id'=>$user['id'],'name'=>$user['name'],'role'=>$user['role']]);
 }
 if($action==='logout'&&$method==='POST'){$_SESSION=[];session_destroy();respond(['success'=>true]);}
 if(empty($_SESSION['user_id']))respond(['error'=>'Sign in to access database records'],401);
 $q=$db->prepare('SELECT id,name,role FROM users WHERE id=?');$q->execute([$_SESSION['user_id']]);$actor=$q->fetch();
 if(!$actor){$_SESSION=[];respond(['error'=>'Session expired'],401);}
 if($action==='session'&&$method==='GET')respond($actor);
 require __DIR__.'/requests.php';
 if($action==='my-rentals'&&$method==='GET'){
  if($actor['role']!=='customer')respond(['error'=>'Customer access required'],403);
  $q=$db->prepare('SELECT id,equipment,start,end,total,status FROM rentals WHERE customer_user_id=? ORDER BY created_at DESC');$q->execute([$actor['id']]);respond(['rentals'=>$q->fetchAll()]);
 }
 if($actor['role']!=='admin')respond(['error'=>'Administrator access required'],403);
 if($action==='equipment-photo'&&$method==='POST'){
  $origin=$_SERVER['HTTP_ORIGIN']??'';if($origin!==''&&parse_url($origin,PHP_URL_HOST)!==explode(':',$_SERVER['HTTP_HOST'])[0])respond(['error'=>'Invalid origin'],403);
  $file=$_FILES['image_file']??null;
  if(!$file||is_array($file['error']))respond(['error'=>'Choose an image within the server upload limit'],422);
  if($file['error']!==UPLOAD_ERR_OK)respond(['error'=>'Image upload failed. Check the file size and PHP upload limit.'],422);
  if($file['size']>5*1024*1024||$file['size']===0)respond(['error'=>'Images must be between 1 byte and 5 MB'],422);
  $mime=(new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);$extensions=['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'];
  $size=@getimagesize($file['tmp_name']);
  if(!isset($extensions[$mime])||!$size||$size[0]*$size[1]>40000000)respond(['error'=>'Upload a valid JPG, PNG, or WebP image under 40 megapixels'],422);
  $id=$_POST['equipment_id']??null;
  if($id!==null){$q=$db->prepare('SELECT id FROM equipment WHERE id=?');$q->execute([$id]);if(!$q->fetch())respond(['error'=>'Equipment not found'],404);}
  $directory=__DIR__.'/../uploads';if(!is_dir($directory)&&!mkdir($directory,0755,true))throw new RuntimeException('Upload directory unavailable');
  $filename=bin2hex(random_bytes(16)).'.'.$extensions[$mime];
  if(!move_uploaded_file($file['tmp_name'],$directory.'/'.$filename))throw new RuntimeException('Upload could not be saved');
  $image='/ProjectVault/uploads/'.$filename;
  if($id!==null){$q=$db->prepare('UPDATE equipment SET image=? WHERE id=?');$q->execute([$image,$id]);}
  respond(['image'=>$image],201);
 }
 if($action==='customers'&&$method==='GET')respond($db->query("SELECT id,name,email FROM users WHERE role='customer' ORDER BY name")->fetchAll());
 if($action==='dashboard'&&$method==='GET'){$equipment=$db->query('SELECT * FROM equipment ORDER BY id')->fetchAll();foreach($equipment as &$e)$e['rate']=(float)$e['rate'];unset($e);$rentals=$db->query('SELECT * FROM rentals ORDER BY created_at DESC')->fetchAll();foreach($rentals as &$r){$r['customer']=decryptField($r['customer']);$r['total']=(float)$r['total'];}$customers=$db->query("SELECT id,name,email FROM users WHERE role='customer' ORDER BY name")->fetchAll();respond(['equipment'=>$equipment,'rentals'=>$rentals,'customers'=>$customers,'requests'=>requestRows($db)]);}
 if($method==='POST'){$origin=$_SERVER['HTTP_ORIGIN']??'';if($origin!==''&&parse_url($origin,PHP_URL_HOST)!==explode(':',$_SERVER['HTTP_HOST'])[0])respond(['error'=>'Invalid origin'],403);$input=json_decode(file_get_contents('php://input'),true,512,JSON_THROW_ON_ERROR);
 if($action==='delete-equipment'){
  $id=filter_var($input['id']??null,FILTER_VALIDATE_INT);
  if(!$id||$id<1)respond(['error'=>'A valid equipment ID is required'],422);
  $db->beginTransaction();$q=$db->prepare('SELECT id,name,status FROM equipment WHERE id=? FOR UPDATE');$q->execute([$id]);$item=$q->fetch();
  if(!$item){$db->rollBack();respond(['error'=>'Equipment not found'],404);}
  $q=$db->prepare('SELECT COUNT(*) FROM rentals WHERE equipment=?');$q->execute([$item['name']]);
  $hasRentals=(bool)$q->fetchColumn();$q=$db->prepare('SELECT COUNT(*) FROM rental_requests WHERE equipment_id=?');$q->execute([$id]);if($hasRentals||$q->fetchColumn()||$item['status']==='Rented'){$db->rollBack();respond(['error'=>'This equipment has rental or request history, or is currently rented, and cannot be deleted.'],409);}
  $q=$db->prepare('DELETE FROM equipment WHERE id=?');$q->execute([$id]);$db->commit();respond(['success'=>true,'id'=>$id]);
 }
 if(in_array($action,['return-rental','link-rental'],true)){
  if(empty($input['id'])||!is_string($input['id']))respond(['error'=>'Rental ID is required'],422);
  $db->beginTransaction();$q=$db->prepare('SELECT * FROM rentals WHERE id=? FOR UPDATE');$q->execute([$input['id']]);$rental=$q->fetch();
  if(!$rental){$db->rollBack();respond(['error'=>'Rental not found'],404);}
  if($action==='return-rental'){
   $q=$db->prepare("UPDATE rentals SET status='Returned' WHERE id=?");$q->execute([$rental['id']]);
  }else{
   $q=$db->prepare("SELECT id,name FROM users WHERE id=? AND role='customer'");$q->execute([$input['customer_user_id']??0]);$customer=$q->fetch();
   if(!$customer){$db->rollBack();respond(['error'=>'Select a valid customer account'],422);}
   $q=$db->prepare('UPDATE rentals SET customer_user_id=?,customer=?,initials=? WHERE id=?');
   $parts=preg_split('/\s+/u',trim($customer['name']));$initials=mb_substr($parts[0],0,1).(isset($parts[1])?mb_substr($parts[1],0,1):'');
   $q->execute([$customer['id'],encryptField($customer['name']),$initials,$rental['id']]);
  }
  $db->commit();respond(['success'=>true,'id'=>$rental['id']]);
 }
 if($action==='equipment'){foreach(['name','category','brand','rate'] as $field)if(!isset($input[$field])||trim((string)$input[$field])==='')respond(['error'=>'Missing '.$field],422);if((float)$input['rate']<=0)respond(['error'=>'Invalid daily rate'],422);$q=$db->prepare('INSERT INTO equipment (name,description,category,rate,status,image) VALUES (?,?,?,?,?,?)');$q->execute([substr($input['name'],0,150),substr($input['description']??'',0,200),$input['category'],$input['rate'],'Available',$input['image']??'']);$input['id']=(int)$db->lastInsertId();$input['status']='Available';respond($input,201);}
 if($action==='rentals'){$customerId=null;if(!empty($input['customer_user_id'])){$q=$db->prepare("SELECT id,name FROM users WHERE id=? AND role='customer'");$q->execute([$input['customer_user_id']]);$customer=$q->fetch();if(!$customer)respond(['error'=>'Customer account not found'],422);$customerId=$customer['id'];$input['customer']=$customer['name'];}$start=DateTimeImmutable::createFromFormat('!Y-m-d',$input['start']??'');$end=DateTimeImmutable::createFromFormat('!Y-m-d',$input['end']??'');if(!$start||!$end||$end<=$start||empty(trim($input['customer']??'')))respond(['error'=>'Valid customer and dates are required'],422);$db->beginTransaction();$q=$db->prepare('SELECT * FROM equipment WHERE name=? FOR UPDATE');$q->execute([$input['equipment']??'']);$eq=$q->fetch();if(!$eq||$eq['status']!=='Available')respond(['error'=>'Equipment is unavailable'],409);$q=$db->prepare("SELECT COUNT(*) FROM rentals WHERE equipment=? AND status='Active' AND start < ? AND end > ?");$q->execute([$eq['name'],$input['end'],$input['start']]);if($q->fetchColumn())respond(['error'=>'Equipment is already booked for those dates'],409);$input['id']='RNT-'.strtoupper(bin2hex(random_bytes(4)));$input['total']=$start->diff($end)->days*(float)$eq['rate'];$q=$db->prepare('INSERT INTO rentals (id,customer,initials,color,equipment,start,end,total,status,customer_user_id) VALUES (?,?,?,?,?,?,?,?,?,?)');$q->execute([$input['id'],encryptField($input['customer']),substr($input['initials']??'',0,2),'purple',$eq['name'],$input['start'],$input['end'],$input['total'],'Active',$customerId]);$db->commit();$input['status']='Active';respond($input,201);}}
 respond(['error'=>'Endpoint not found'],404);
}catch(Throwable $e){if(isset($db)&&$db->inTransaction())$db->rollBack();error_log($e->getMessage());respond(['error'=>'Request could not be completed. Check the server configuration.'],500);}
