<?php
// Included after the API has authenticated the session. No standalone access.
if(!isset($db,$actor,$action)){http_response_code(404);exit;}
function requestRows(PDO $db,?int $customerId=null): array {
 $sql='SELECT q.*,e.name AS equipment,e.image,e.category,u.name AS customer,u.email FROM rental_requests q JOIN equipment e ON e.id=q.equipment_id JOIN users u ON u.id=q.customer_user_id';
 $q=$db->prepare($sql.($customerId!==null?' WHERE q.customer_user_id=?':'').' ORDER BY q.created_at DESC,q.id DESC');$q->execute($customerId!==null?[$customerId]:[]);$rows=$q->fetchAll();
 foreach($rows as &$row){$row['total']=(float)$row['total'];$row['daily_rate']=(float)$row['daily_rate'];}return $rows;
}
function requestDates(array $input): array {
 foreach(['start','end'] as $key){if(!isset($input[$key])||!is_string($input[$key]))respond(['error'=>'Pickup and return dates are required'],422);$date=DateTimeImmutable::createFromFormat('!Y-m-d',$input[$key]);if(!$date||$date->format('Y-m-d')!==$input[$key])respond(['error'=>'Enter valid pickup and return dates'],422);$dates[]=$date;}
 if($dates[0]->format('Y-m-d')<(new DateTimeImmutable('now',new DateTimeZone('Asia/Shanghai')))->format('Y-m-d')||$dates[1]<=$dates[0])respond(['error'=>'Pickup must be today or later, and return must be after pickup'],422);
 return $dates;
}
if($action==='customer-workspace'&&$method==='GET'){
 if($actor['role']!=='customer')respond(['error'=>'Customer access required'],403);
 $items=$db->query('SELECT id,name,description,category,rate,status,image FROM equipment ORDER BY id DESC')->fetchAll();
 $bookings=$db->query("SELECT equipment,start,end FROM rentals WHERE status IN ('Active','Due today')")->fetchAll();
 foreach($items as &$item){$item['rate']=(float)$item['rate'];$item['booked_dates']=array_values(array_map(fn($r)=>['start'=>$r['start'],'end'=>$r['end']],array_filter($bookings,fn($r)=>$r['equipment']===$item['name'])));}unset($item);
 $q=$db->prepare('SELECT id,equipment,start,end,total,status FROM rentals WHERE customer_user_id=? ORDER BY created_at DESC');$q->execute([$actor['id']]);
 respond(['equipment'=>$items,'rentals'=>$q->fetchAll(),'requests'=>requestRows($db,(int)$actor['id'])]);
}
if(in_array($action,['request-rental','review-request'],true)&&$method==='POST'){
 $input=json_decode(file_get_contents('php://input'),true);if(!is_array($input))respond(['error'=>'Invalid request data'],422);
 if($action==='request-rental'){
  if($actor['role']!=='customer')respond(['error'=>'Customer access required'],403);
  [$start,$end]=requestDates($input);$id=filter_var($input['equipment_id']??null,FILTER_VALIDATE_INT);if(!$id||$id<1)respond(['error'=>'Select valid equipment'],422);
  $note=$input['note']??'';if(!is_string($note)||mb_strlen($note)>1000)respond(['error'=>'Notes must be 1,000 characters or fewer'],422);
  $db->beginTransaction();$q=$db->prepare('SELECT * FROM equipment WHERE id=? FOR UPDATE');$q->execute([$id]);$item=$q->fetch();
  if(!$item||$item['status']!=='Available'){$db->rollBack();respond(['error'=>'This equipment is currently unavailable for requests'],409);}
  $q=$db->prepare("SELECT COUNT(*) FROM rentals WHERE equipment=? AND status IN ('Active','Due today') AND start < ? AND end > ?");$q->execute([$item['name'],$input['end'],$input['start']]);
  if($q->fetchColumn()){$db->rollBack();respond(['error'=>'Equipment is already booked for these dates. Please choose different dates.'],409);}
  $q=$db->prepare("SELECT COUNT(*) FROM rental_requests WHERE customer_user_id=? AND equipment_id=? AND start=? AND end=? AND status='Pending'");$q->execute([$actor['id'],$id,$input['start'],$input['end']]);
  if($q->fetchColumn()){$db->rollBack();respond(['error'=>'You already have a pending request for this equipment and these dates'],409);}
  $requestId='REQ-'.strtoupper(bin2hex(random_bytes(6)));$total=$start->diff($end)->days*(float)$item['rate'];
  $q=$db->prepare('INSERT INTO rental_requests (id,customer_user_id,equipment_id,start,end,daily_rate,total,note) VALUES (?,?,?,?,?,?,?,?)');$q->execute([$requestId,$actor['id'],$id,$input['start'],$input['end'],$item['rate'],$total,trim($note)]);$db->commit();
  respond(['id'=>$requestId,'status'=>'Pending','total'=>$total],201);
 }
 if($actor['role']!=='admin')respond(['error'=>'Administrator access required'],403);
 if(!is_string($input['id']??null)||!in_array($input['decision']??null,['Approved','Declined'],true))respond(['error'=>'Select a valid request and decision'],422);
 $reviewNote=$input['review_note']??'';if(!is_string($reviewNote)||mb_strlen($reviewNote)>500)respond(['error'=>'Review notes must be 500 characters or fewer'],422);
 // Lock equipment before the request so approvals serialize with all booking creation.
 $q=$db->prepare('SELECT equipment_id FROM rental_requests WHERE id=?');$q->execute([$input['id']]);$equipmentId=$q->fetchColumn();if(!$equipmentId)respond(['error'=>'Request not found'],404);
 $db->beginTransaction();$q=$db->prepare('SELECT * FROM equipment WHERE id=? FOR UPDATE');$q->execute([$equipmentId]);$item=$q->fetch();
 $q=$db->prepare('SELECT * FROM rental_requests WHERE id=? FOR UPDATE');$q->execute([$input['id']]);$request=$q->fetch();
 if(!$request||$request['status']!=='Pending'){$db->rollBack();respond(['error'=>'This request has already been reviewed'],409);}
 $rentalId=null;
 if($input['decision']==='Approved'){
  $today=(new DateTimeImmutable('now',new DateTimeZone('Asia/Shanghai')))->format('Y-m-d');
  if(!$item||$item['status']!=='Available'||$request['start']<$today){$db->rollBack();respond(['error'=>'Equipment is unavailable or the requested pickup date has passed'],409);}
  $q=$db->prepare("SELECT COUNT(*) FROM rentals WHERE equipment=? AND status IN ('Active','Due today') AND start < ? AND end > ?");$q->execute([$item['name'],$request['end'],$request['start']]);
  if($q->fetchColumn()){$db->rollBack();respond(['error'=>'Equipment has a conflicting booking. Choose another request or decline this one.'],409);}
  $q=$db->prepare("SELECT name FROM users WHERE id=? AND role='customer'");$q->execute([$request['customer_user_id']]);$name=$q->fetchColumn();if(!$name){$db->rollBack();respond(['error'=>'Customer account is unavailable'],409);}
  $initials=mb_substr($name,0,1);$rentalId='RNT-'.strtoupper(bin2hex(random_bytes(6)));
  $q=$db->prepare("INSERT INTO rentals (id,customer_user_id,customer,initials,color,equipment,start,end,total,status) VALUES (?,?,?,?,'purple',?,?,?,?,'Active')");$q->execute([$rentalId,$request['customer_user_id'],encryptField($name),$initials,$item['name'],$request['start'],$request['end'],$request['total']]);
 }
 $q=$db->prepare('UPDATE rental_requests SET status=?,review_note=?,rental_id=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?');$q->execute([$input['decision'],trim($reviewNote),$rentalId,$request['id']]);$db->commit();
 respond(['id'=>$request['id'],'status'=>$input['decision'],'rental_id'=>$rentalId]);
}
