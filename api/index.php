<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, private');
session_start(['cookie_httponly'=>true,'cookie_secure'=>!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off','cookie_samesite'=>'Strict','use_strict_mode'=>true,'use_only_cookies'=>true]);
function respond(mixed $data,int $status=200): never {
 global $db,$method,$actor,$action,$event,$input;
 if($status<300&&$method==='POST'&&isset($actor)&&$action!=='logout'){
  $label=$event??($action==='review-request'?($input['decision'].' request'):$action);
  $label=['save-category'=>'Policy saved','equipment'=>'Asset added','update-asset'=>'Asset updated','equipment-photo'=>'Equipment photo saved','rentals'=>'Loan issued','request-rental'=>'Loan requested','return-rental'=>'Loan returned','delete-equipment'=>'Asset deleted','link-rental'=>'Loan linked'][$label]??$label;
  $target=$data['id']??$_POST['equipment_id']??'';
  try{
   $log=$db->prepare('INSERT INTO activity_log(actor_id,action,target) VALUES(?,?,?)');
   $log->execute([$actor['id'],$label,(string)$target]);
  }catch(Throwable $error){error_log($error->getMessage());}
 }
 http_response_code($status);echo json_encode($data);exit;}
if(!file_exists(__DIR__.'/config.local.php')) respond(['error'=>'Database is not configured. Follow README.md.'],503);
$config=require __DIR__.'/config.local.php';
require __DIR__.'/security.php';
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
  $input=json_decode(file_get_contents('php://input'),true);$role=$action==='login-admin'?'admin':'customer';
  if(!is_array($input)||!is_string($input['email']??null)||!is_string($input['password']??null))respond(['error'=>'Enter your email address and password'],422);
  $email=strtolower(trim($input['email']));$password=$input['password'];
  if(strlen($email)>190||!filter_var($email,FILTER_VALIDATE_EMAIL)||$password===''||strlen($password)>4096)respond(['error'=>'Invalid email or password for this portal'],401);
  $q=$db->prepare('SELECT id,name,password_hash,role,session_version FROM users WHERE email=? AND role=? AND enabled=1');$q->execute([$email,$role]);$user=$q->fetch();
  if(!$user||!password_verify($password,$user['password_hash']))respond(['error'=>'Invalid email or password for this portal'],401);
  session_regenerate_id(true);$_SESSION=['user_id'=>$user['id'],'version'=>(int)$user['session_version']];respond(['id'=>$user['id'],'name'=>$user['name'],'role'=>$user['role']]);
 }
 if($action==='logout'&&$method==='POST'){$_SESSION=[];session_destroy();respond(['success'=>true]);}
 if(empty($_SESSION['user_id']))respond(['error'=>'Sign in to access database records'],401);
 $q=$db->prepare('SELECT id,name,role,email FROM users WHERE id=? AND enabled=1 AND session_version=?');$q->execute([$_SESSION['user_id'],$_SESSION['version']??0]);$actor=$q->fetch();
 if(!$actor){$_SESSION=[];respond(['error'=>'Session expired'],401);}
 if($action==='session'&&$method==='GET')respond($actor);
 require __DIR__.'/school.php';
 require __DIR__.'/payments.php';
 require __DIR__.'/workspace.php';
 require __DIR__.'/requests.php';
 if($action==='my-rentals'&&$method==='GET'){
  if($actor['role']!=='customer')respond(['error'=>'Borrower access required'],403);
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
  if($id!==null){$q=$db->prepare("SELECT id FROM equipment WHERE id=? AND service_state <> 'Archived'");$q->execute([$id]);if(!$q->fetch())respond(['error'=>'Equipment not found'],404);}
  $directory=__DIR__.'/../uploads';if(!is_dir($directory)&&!mkdir($directory,0755,true))throw new RuntimeException('Upload directory unavailable');
  $filename=bin2hex(random_bytes(16)).'.'.$extensions[$mime];
  if(!move_uploaded_file($file['tmp_name'],$directory.'/'.$filename))throw new RuntimeException('Upload could not be saved');
  $image='/ProjectVault/uploads/'.$filename;
  if($id!==null){$q=$db->prepare('UPDATE equipment SET image=? WHERE id=?');$q->execute([$image,$id]);}
  respond(['image'=>$image],201);
 }
 if($action==='customers'&&$method==='GET')respond($db->query("SELECT id,name,email FROM users WHERE role='customer' AND enabled=1 ORDER BY name")->fetchAll());
 if($action==='dashboard'&&$method==='GET'){$equipment=$db->query("SELECT * FROM equipment WHERE service_state <> 'Archived' ORDER BY id")->fetchAll();foreach($equipment as &$e)$e['rate']=(float)$e['rate'];unset($e);$rentals=$db->query('SELECT * FROM rentals ORDER BY created_at DESC')->fetchAll();foreach($rentals as &$r){$r['customer']=decryptField($r['customer']);$r['total']=(float)$r['total'];}$customers=$db->query("SELECT id,name,email FROM users WHERE role='customer' AND enabled=1 ORDER BY name")->fetchAll();respond(['equipment'=>$equipment,'rentals'=>$rentals,'customers'=>$customers,'requests'=>requestRows($db)]+workspaceData($db,$actor));}
 if($method==='POST'){$origin=$_SERVER['HTTP_ORIGIN']??'';if($origin!==''&&parse_url($origin,PHP_URL_HOST)!==explode(':',$_SERVER['HTTP_HOST'])[0])respond(['error'=>'Invalid origin'],403);$input=json_decode(file_get_contents('php://input'),true,512,JSON_THROW_ON_ERROR);
 if($action==='delete-equipment'){
  $id=filter_var($input['id']??null,FILTER_VALIDATE_INT);
  if(!$id||$id<1)respond(['error'=>'A valid equipment ID is required'],422);
  $db->beginTransaction();$q=$db->prepare('SELECT id,name,status FROM equipment WHERE id=? FOR UPDATE');$q->execute([$id]);$item=$q->fetch();
  if(!$item){$db->rollBack();respond(['error'=>'Equipment not found'],404);}
  $q=$db->prepare('SELECT COUNT(*) FROM rentals WHERE equipment=?');$q->execute([$item['name']]);
  $hasRentals=(bool)$q->fetchColumn();$q=$db->prepare('SELECT COUNT(*) FROM rental_requests WHERE equipment_id=?');$q->execute([$id]);if($hasRentals||$q->fetchColumn()||$item['status']==='Rented'){$db->rollBack();respond(['error'=>'This equipment has loan or request history, or is currently borrowed, and cannot be deleted.'],409);}
  $q=$db->prepare('DELETE FROM equipment WHERE id=?');$q->execute([$id]);$db->commit();respond(['success'=>true,'id'=>$id]);
 }
 if(in_array($action,['return-rental','link-rental'],true)){
  if(empty($input['id'])||!is_string($input['id']))respond(['error'=>'Loan ID is required'],422);
  $db->beginTransaction();$q=$db->prepare('SELECT * FROM rentals WHERE id=? FOR UPDATE');$q->execute([$input['id']]);$rental=$q->fetch();
  if(!$rental){$db->rollBack();respond(['error'=>'Loan not found'],404);}
  if($action==='return-rental'){
   if($rental['status']==='Returned')respond(['error'=>'Already returned'],409);
   if(isset($input['inspection'])){
    $state=$input['inspection'];
    if(!in_array($state,['Available','Damaged','Under maintenance','Pending inspection'],true))respond(['error'=>'Invalid inspection'],422);
    $q=$db->prepare("UPDATE equipment SET service_state=? WHERE name=? AND service_state NOT IN ('Archived','Lost')");
    $q->execute([$state,$rental['equipment']]);
   }
   $q=$db->prepare("UPDATE rentals SET status='Returned' WHERE id=?");$q->execute([$rental['id']]);
  }else{
   if($rental['rental_rate']>0&&$rental['customer_user_id'])respond(['error'=>'A linked paid rental cannot be reassigned'],409);
   $q=$db->prepare("SELECT id,name FROM users WHERE id=? AND role='customer' AND enabled=1");$q->execute([$input['customer_user_id']??0]);$customer=$q->fetch();
   if(!$customer){$db->rollBack();respond(['error'=>'Select a valid borrower account'],422);}
   $q=$db->prepare('UPDATE rentals SET customer_user_id=?,customer=?,initials=? WHERE id=?');
   $parts=preg_split('/\s+/u',trim($customer['name']));$initials=mb_substr($parts[0],0,1).(isset($parts[1])?mb_substr($parts[1],0,1):'');
   $q->execute([$customer['id'],encryptField($customer['name']),$initials,$rental['id']]);
  }
  $db->commit();respond(['success'=>true,'id'=>$rental['id']]);
 }
 if(in_array($action,['equipment','update-asset'],true))saveAsset($db,$input,$action==='update-asset');
 if($action==='rentals'){$customerId=null;if(!empty($input['customer_user_id'])){$q=$db->prepare("SELECT id,name FROM users WHERE id=? AND role='customer' AND enabled=1");$q->execute([$input['customer_user_id']]);$customer=$q->fetch();if(!$customer)respond(['error'=>'Borrower account not found'],422);$customerId=$customer['id'];$input['customer']=$customer['name'];}requestDates($input);if(!schoolField($input,'customer'))respond(['error'=>'Enter a borrower'],422);$db->beginTransaction();$q=$db->prepare('SELECT * FROM equipment WHERE name=? FOR UPDATE');$q->execute([$input['equipment']??'']);$eq=$q->fetch();if(!$eq||$eq['status']!=='Available')respond(['error'=>'Equipment is unavailable'],409);$supervisor=checkLoan($db,$eq,$input,$input);$input['id']='PV-'.strtoupper(bin2hex(random_bytes(4)));$input['total']=loanPrice($eq,$input);$q=$db->prepare('INSERT INTO rentals (id,customer,initials,color,equipment,start,end,total,status,customer_user_id,supervisor,rental_rate) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');$q->execute([$input['id'],encryptField($input['customer']),mb_substr($input['initials']??'',0,2),'purple',$eq['name'],$input['start'],$input['end'],$input['total'],'Active',$customerId,$supervisor,$eq['rental_rate']]);$db->commit();$input['status']='Active';respond($input,201);}}
 respond(['error'=>'Endpoint not found'],404);
}catch(Throwable $e){if(isset($db)&&$db->inTransaction())$db->rollBack();error_log($e->getMessage());respond(['error'=>'Request could not be completed. Check the server configuration.'],500);}
