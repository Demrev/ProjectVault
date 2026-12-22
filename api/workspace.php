<?php
if(!isset($actor,$db,$action)){http_response_code(404);exit;}

function workspaceData(PDO $db,array $actor): array {
 $photo=$db->prepare('SELECT revision FROM profile_photos WHERE user_id=?');
 $photo->execute([$actor['id']]);
 $actor['photo']=$photo->fetchColumn()?:null;
 $data=['profile'=>$actor,'rules'=>schoolCatalog(),'billing'=>billingData($db,$actor)];
 if($actor['role']==='admin'){
  $data['accounts']=$db->query("SELECT id,name,email,role,enabled FROM users ORDER BY name,id")->fetchAll();
  $data['activity']=$db->query("SELECT l.id,l.actor_id,u.name,l.action,l.target,UNIX_TIMESTAMP(l.logged_at) AS stamp
   FROM activity_log l LEFT JOIN users u ON u.id=l.actor_id ORDER BY l.id DESC LIMIT 100")->fetchAll();
 }
 return $data;
}

if($action==='profile-photo'){
 $id=$actor['id'];
 if($method==='GET'){
  $query=$db->prepare('SELECT photo FROM profile_photos WHERE user_id=? AND revision=?');
  $query->execute([$id,$_GET['v']??'']);
  $photo=$query->fetchColumn();
  if(!$photo)respond(['error'=>'Photo not found'],404);
  header('Content-Type: image/jpeg');
  echo $photo;
  exit;
 }
 if($method!=='POST')respond(['error'=>'POST required'],405);
 if(($_POST['remove']??'')==='1'){
  $db->prepare('DELETE FROM profile_photos WHERE user_id=?')->execute([$id]);
  $event='Profile photo removed';
  respond(['success'=>true]);
 }
 $file=$_FILES['photo']??null;
 if(($file['error']??null)!==UPLOAD_ERR_OK||$file['size']>1048576||!is_uploaded_file($file['tmp_name']))
  respond(['error'=>'Choose a smaller photo and try again.'],422);
 $image=@getimagesize($file['tmp_name']);
 if(!$image||$image[2]!==IMAGETYPE_JPEG||$image[0]!==$image[1]||$image[0]>512)
  respond(['error'=>'Invalid profile picture. Choose another image.'],422);
 $revision=bin2hex(random_bytes(16));
 $query=$db->prepare('INSERT INTO profile_photos(user_id,revision,photo) VALUES(?,?,?)
  ON DUPLICATE KEY UPDATE revision=VALUES(revision),photo=VALUES(photo)');
 $query->execute([$id,$revision,file_get_contents($file['tmp_name'])]);
 $event='Profile photo saved';
 respond(['success'=>true]);
}

if(!in_array($action,['save-user','save-profile','save-category'],true))return;
if($method!=='POST')respond(['error'=>'POST required'],405);
$self=$action==='save-profile';
if(!$self&&$actor['role']!=='admin')respond(['error'=>'Administrator access required'],403);
$data=json_decode(file_get_contents('php://input'),true);
if(!is_array($data))respond(['error'=>'Invalid form data'],422);

if($action==='save-category'){
 $category=schoolField($data,'category',50);
 $days=filter_var($data['days']??null,FILTER_VALIDATE_INT);
 $approval=$data['approval']??'';
 if($category===''||is_numeric($category)||in_array(strtolower($category),['__proto__','constructor','prototype','all equipment','available','reserved','borrowed','under maintenance','lost','damaged','pending inspection'],true))
  respond(['error'=>'Choose a different category name'],422);
 $rules=schoolCatalog();
 foreach($rules as $key=>$rule){
  if(strcasecmp($key,$category)===0&&($category!==$key||empty($data['edit'])))respond(['error'=>'Category already exists'],409);
 }
 $min=($rules[$category][0]??null)==='LIB'?7:0;
 if(!in_array($approval,['Standard','Admin approval','Faculty supervision'],true)||$days===false||$days<$min||$days>365||($approval==='Faculty supervision')!==($days===0))
  respond(['error'=>'Use zero days for faculty supervision, 7 or more for books, and 1 to 365 for other loans'],422);
 $q=$db->prepare('INSERT INTO category_rules(category,max_days,approval) VALUES (?,?,?) ON DUPLICATE KEY UPDATE max_days=VALUES(max_days),approval=VALUES(approval)');
 $q->execute([$category,$days,$approval]);
 respond(['id'=>$category]);
}
$id=$self?(int)$actor['id']:filter_var($data['id']??0,FILTER_VALIDATE_INT);
if($id===false||$id<0)respond(['error'=>'Invalid account'],422);
if(!$self&&$id===(int)$actor['id'])respond(['error'=>'Use Settings to edit your own profile'],403);
$name=schoolField($data,'name');
$email=strtolower(schoolField($data,'email',190));
$password=$data['password']??'';
if($name===''||!filter_var($email,FILTER_VALIDATE_EMAIL))respond(['error'=>'Enter a name and valid email'],422);
if(!is_string($password)||((!$id||$password!=='')&&(strlen($password)<12||strlen($password)>72||str_contains($password,"\0"))))
 respond(['error'=>'Use a password of 12 to 72 bytes'],422);
if($password!==($data['confirmation']??''))respond(['error'=>'Passwords must match'],422);
$role=$self?$actor['role']:($data['role']??'');
$enabled=$self?1:filter_var($data['enabled']??1,FILTER_VALIDATE_INT);
if(!in_array($role,['admin','customer'],true)||!in_array($enabled,[0,1],true))respond(['error'=>'Invalid role or access status'],422);
$hash=$password!==''?password_hash($password,defined('PASSWORD_ARGON2ID')?PASSWORD_ARGON2ID:PASSWORD_BCRYPT):null;
$db->beginTransaction();
try{
 $q=$db->prepare('SELECT id,role,enabled,password_hash,session_version FROM users WHERE id IN (?,?) ORDER BY id FOR UPDATE');
 $q->execute([$actor['id'],$id]);
 $rows=array_column($q->fetchAll(),null,'id');
 $current=$rows[$actor['id']];
 if(!$current['enabled']||$current['role']!==$actor['role']||(int)$current['session_version']!==($_SESSION['version']??0))respond(['error'=>'Sign in again'],401);
 if($self&&(!is_string($data['current']??null)||!password_verify($data['current'],$current['password_hash'])))respond(['error'=>'Check your current password'],422);
 if($id){
  if(!isset($rows[$id]))respond(['error'=>'Account no longer exists'],404);
  $old=$rows[$id];
  if($old['role']!==$role){
   $q=$db->prepare("SELECT 1 FROM rentals WHERE customer_user_id=? AND status!='Returned' UNION ALL SELECT 1 FROM rental_requests WHERE customer_user_id=? AND status='Pending' LIMIT 1");
   $q->execute([$id,$id]);
   if($q->fetchColumn())respond(['error'=>'Resolve open loans and pending requests before changing roles'],409);
  }
  $q=$db->prepare('UPDATE users SET name=?,email=?,role=?,enabled=?,password_hash=COALESCE(?,password_hash),session_version=session_version+1 WHERE id=?');
  $q->execute([$name,$email,$role,$enabled,$hash,$id]);
  $event=$self?'Profile updated':($enabled!==(int)$old['enabled']?($enabled?'Account restored':'Account suspended'):($hash?'Password reset':'Account updated'));
 }else{
  $q=$db->prepare('INSERT INTO users(name,email,role,enabled,password_hash) VALUES(?,?,?,?,?)');
  $q->execute([$name,$email,$role,$enabled,$hash]);
  $id=(int)$db->lastInsertId();
  $event='Account created';
 }
 $db->commit();
 if($self){session_regenerate_id(true);$_SESSION['version']=(int)$current['session_version']+1;}
 respond(['id'=>$id]);
}catch(PDOException $e){
 if($db->inTransaction())$db->rollBack();
 if(($e->errorInfo[1]??0)===1062)respond(['error'=>'That email is already registered'],409);
 throw $e;
}
