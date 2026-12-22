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
function uploadPhoto($cookie,$equipmentId=null,$contents=null){
 $boundary='photo-'.bin2hex(random_bytes(8));$bytes=$contents??base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=');
 $body="--$boundary\r\nContent-Disposition: form-data; name=\"image_file\"; filename=\"test.png\"\r\nContent-Type: image/png\r\n\r\n".$bytes."\r\n";
 if($equipmentId!==null)$body.="--$boundary\r\nContent-Disposition: form-data; name=\"equipment_id\"\r\n\r\n$equipmentId\r\n";
 $body.="--$boundary--\r\n";
 $options=['method'=>'POST','ignore_errors'=>true,'timeout'=>10,'header'=>"Content-Type: multipart/form-data; boundary=$boundary\r\nCookie: $cookie\r\n",'content'=>$body];
 $result=file_get_contents('http://localhost/ProjectVault/api/index.php?action=equipment-photo',false,stream_context_create(['http'=>$options]));preg_match('/\s(\d{3})\s/',$http_response_header[0]??'',$status);
 return [(int)($status[1]??0),json_decode($result?:'null',true)];
}
try{
 [$status]=requestApi('login-customer',['email'=>['invalid'],'password'=>'a password']);check($status===422,'Login rejects non-string email input');
 [$status]=requestApi('login-admin',['email'=>'admin@example.invalid','password'=>['invalid']]);check($status===422,'Login rejects non-string password input');
 $registration=['name'=>'Registration check','email'=>"register-$suffix@example.invalid",'password'=>$password,'password_confirmation'=>$password,'role'=>'admin'];
 [$status]=requestApi('register-customer',array_merge($registration,['email'=>'invalid']));check($status===422,'Registration rejects invalid email');
 [$status]=requestApi('register-customer',array_merge($registration,['password'=>'short','password_confirmation'=>'short']));check($status===422,'Registration rejects short passwords');
 [$status]=requestApi('register-customer',array_merge($registration,['password_confirmation'=>'different-password']));check($status===422,'Registration rejects password mismatch');
 [$status,$registered,$registeredCookie]=requestApi('register-customer',$registration);
 $registeredId=$registered['id']??null;
 // Keep cleanup separate: existing account fixture indexes below must remain stable.
 check($status===201&&$registered['role']==='customer','Registration creates customer even when admin role is submitted');
 $q=$db->prepare('SELECT password_hash FROM users WHERE id=?');$q->execute([$registeredId]);$hash=$q->fetchColumn();check($hash!==$password&&password_verify($password,$hash),'Registration stores a verifiable password hash');
 [$status,$data]=requestApi('session',null,$registeredCookie);check($status===200&&(int)$data['id']===$registeredId,'Registration signs in the new customer');
 [$status]=requestApi('dashboard',null,$registeredCookie);check($status===403,'Registered customer has no admin access');
 [$status]=requestApi('register-customer',$registration);check($status===409,'Duplicate registration is rejected');
 requestApi('logout',[],$registeredCookie);
 [$status,$data,$registeredCookie]=requestApi('login-customer',['email'=>'  '.strtoupper($registration['email']).'  ','password'=>$password]);check($status===200,'New customer can sign in with a normalized email after logout');requestApi('logout',[],$registeredCookie);
 foreach(['admin','customer','customer'] as $i=>$role){$q=$db->prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)');$q->execute(['Auth check '.$i,"auth-$suffix-$i@example.invalid",password_hash($password,PASSWORD_DEFAULT),$role]);$ids[]=(int)$db->lastInsertId();}
 for($i=1;$i<=2;$i++){$rid='TEST-'.$suffix.'-'.$i;$iv=random_bytes(12);$cipher=openssl_encrypt('Auth check '.$i,'aes-256-gcm',hex2bin($c['encryption_key']),OPENSSL_RAW_DATA,$iv,$tag);$q=$db->prepare("INSERT INTO rentals (id,customer,customer_user_id,initials,color,equipment,start,end,total,status) VALUES (?,?,?,'AC','purple','Test equipment','2026-11-14','2026-11-15',85,'Active')");$q->execute([$rid,base64_encode($iv.$tag.$cipher),$ids[$i]]);$rentalIds[]=$rid;}
 [$status]=requestApi('dashboard');check($status===401,'Anonymous admin access denied');
 [$status]=requestApi('login-admin',['email'=>"auth-$suffix-1@example.invalid",'password'=>$password]);check($status===401,'Customer cannot sign in through admin form');
 [$status]=requestApi('login-customer',['email'=>"auth-$suffix-0@example.invalid",'password'=>$password]);check($status===401,'Admin cannot sign in through customer form');
 [$status,$data,$cookie]=requestApi('login-customer',['email'=>"auth-$suffix-1@example.invalid",'password'=>$password]);check($status===200&&$data['role']==='customer','Customer sign-in succeeds');
 [$status,$data]=requestApi('my-rentals',null,$cookie);check($status===200&&count($data['rentals'])===1&&$data['rentals'][0]['id']===$rentalIds[0],'Customer sees only their own rental');
 [$status]=requestApi('dashboard',null,$cookie);check($status===403,'Customer cannot read admin dashboard');
 [$status]=requestApi('equipment',[], $cookie);check($status===403,'Customer cannot create equipment');
 [$status]=requestApi('rentals',[], $cookie);check($status===403,'Customer cannot create admin bookings');
 requestApi('logout',[],$cookie);[$status]=requestApi('session',null,$cookie);check($status===401,'Logout invalidates session');
 [$status,$data,$cookie]=requestApi('login-admin',['email'=>"auth-$suffix-0@example.invalid",'password'=>$password]);check($status===200&&$data['role']==='admin','Admin sign-in succeeds');
 [$status,$dashboard]=requestApi('dashboard',null,$cookie);check($status===200,'Admin dashboard accessible');
 check(count(array_filter($dashboard['customers'],fn($c)=>(int)$c['id']===$registeredId))===1,'New registrations appear in admin customer directory');
 $equipmentName='Sync check '.$suffix;
 [$status,$createdEquipment]=requestApi('equipment',['name'=>$equipmentName,'category'=>'Cameras','brand'=>'Test','description'=>'Temporary integration fixture','rate'=>85,'image'=>''], $cookie);
 if(isset($createdEquipment['id']))$equipmentIds[]=$createdEquipment['id'];check($status===201,'Admin creates equipment for a connected booking');
 [$status,$image]=uploadPhoto($cookie);if(isset($image['image']))$uploadPaths[]=$image['image'];check($status===201,'Admin can upload a new equipment photo');
 [$status,$replacement]=uploadPhoto($cookie,$createdEquipment['id']);if(isset($replacement['image']))$uploadPaths[]=$replacement['image'];check($status===201,'Admin can replace an equipment photo');
 $q=$db->prepare('SELECT image FROM equipment WHERE id=?');$q->execute([$createdEquipment['id']]);check($q->fetchColumn()===$replacement['image'],'Replacement photo persists in MySQL');
 $imageResponse=file_get_contents('http://localhost'.$replacement['image']);check($imageResponse!==false&&strlen($imageResponse)>0,'Uploaded image can be served by XAMPP');
 [$status]=uploadPhoto($cookie,null,'<?php echo "not an image";');check($status===422,'Image upload rejects executable content despite PNG filename');
 [$status]=uploadPhoto('');check($status===401,'Anonymous image uploads are blocked');
 $booking=['customer'=>'Ignored client name','customer_user_id'=>$ids[1],'equipment'=>$createdEquipment['name'],'start'=>date('Y-m-d',strtotime('+3 days')),'end'=>date('Y-m-d',strtotime('+5 days')),'total'=>1,'initials'=>'AC'];
 [$status,$created]=requestApi('rentals',$booking,$cookie);if(isset($created['id']))$rentalIds[]=$created['id'];
 check($status===201&&$created['total']==0&&$created['customer']==='Auth check 1','Admin booking uses linked account and free borrowing');
 [$status]=requestApi('rentals',$booking,$cookie);check($status===409,'Overlapping connected booking is rejected');
 [$status,$data,$customerCookie]=requestApi('login-customer',['email'=>"auth-$suffix-1@example.invalid",'password'=>$password]);
 [$status]=uploadPhoto($customerCookie,$createdEquipment['id']);check($status===403,'Customers cannot replace equipment photos');
 [$status,$data]=requestApi('my-rentals',null,$customerCookie);check(count(array_filter($data['rentals'],fn($r)=>$r['id']===$created['id']))===1,'Admin-created rental appears in correct customer dashboard');
 [$status]=requestApi('return-rental',['id'=>$created['id']],$customerCookie);check($status===403,'Customer cannot mark rentals returned');
 [$status]=requestApi('link-rental',['id'=>$created['id'],'customer_user_id'=>$ids[2]],$customerCookie);check($status===403,'Customer cannot change rental ownership');
 [$status,$data,$secondCookie]=requestApi('login-customer',['email'=>"auth-$suffix-2@example.invalid",'password'=>$password]);
 [$status,$data]=requestApi('my-rentals',null,$secondCookie);check(count(array_filter($data['rentals'],fn($r)=>$r['id']===$created['id']))===0,'Other customers cannot see the connected booking');
 [$status]=requestApi('link-rental',['id'=>$created['id'],'customer_user_id'=>$ids[0]],$cookie);check($status===422,'Administrator account cannot be assigned as customer');
 [$status]=requestApi('link-rental',['id'=>$created['id'],'customer_user_id'=>$ids[2]],$cookie);check($status===200,'Admin can link an existing booking to a customer');
 [$status,$data]=requestApi('my-rentals',null,$customerCookie);check(count(array_filter($data['rentals'],fn($r)=>$r['id']===$created['id']))===0,'Previous customer loses access after reassignment');
 [$status,$data]=requestApi('my-rentals',null,$secondCookie);check(count(array_filter($data['rentals'],fn($r)=>$r['id']===$created['id']))===1,'New customer sees the linked booking');
 [$status]=requestApi('return-rental',['id'=>$created['id']],$cookie);check($status===200,'Admin marks rental returned');
 [$status,$data]=requestApi('my-rentals',null,$secondCookie);$returned=array_values(array_filter($data['rentals'],fn($r)=>$r['id']===$created['id']));check($returned[0]['status']==='Returned','Returned status synchronizes to customer dashboard');
 requestApi('logout',[],$cookie);requestApi('logout',[],$customerCookie);requestApi('logout',[],$secondCookie);
}finally{foreach($rentalIds as $id){$q=$db->prepare('DELETE FROM rentals WHERE id=?');$q->execute([$id]);}foreach($equipmentIds as $id){$q=$db->prepare('DELETE FROM equipment WHERE id=?');$q->execute([$id]);}foreach($uploadPaths as $path){if(preg_match('~^/ProjectVault/uploads/([a-f0-9]{32}\.(?:png|jpg|webp))$~',$path,$match))unlink(__DIR__.'/../uploads/'.$match[1]);}if(!empty($registeredId))$ids[]=$registeredId;foreach($ids as $id){$q=$db->prepare('DELETE FROM users WHERE id=?');$q->execute([$id]);}}
