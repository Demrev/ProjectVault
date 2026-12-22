<?php
if(!isset($db,$actor)){http_response_code(404);exit;}
function schoolCatalog(): array {
 global $db;
 static $catalog;
 if(isset($catalog))return $catalog;
 $catalog=json_decode(file_get_contents(__DIR__.'/../database/school.json'),true,512,JSON_THROW_ON_ERROR);
 foreach($db->query('SELECT category,max_days,approval FROM category_rules') as $row){
  $key=$row['category'];
  $catalog[$key]??=['EQ'];
  $catalog[$key][1]=(int)$row['max_days'];
  $catalog[$key][2]=$row['approval'];
 }
 return $catalog;
}
function schoolField(array $data,string $key,int $max=100): string {
 $value=$data[$key]??'';
 if(!is_string($value)||mb_strlen(trim($value))>$max)respond(['error'=>"Invalid $key"],422);
 return trim($value);
}
function saveAsset(PDO $db,array $input,bool $edit): never {
 $rate=$input['rental_rate']??null;
 if($rate!==null&&!preg_match('/^\d{1,8}(\.\d{1,2})?$/D',(string)$rate))respond(['error'=>'Enter a valid daily rate'],422);
 $fields=[];
 foreach(['brand','model','serial_number','storage_location','item_condition','service_state'] as $key)$fields[$key]=schoolField($input,$key);
 $fields['item_condition']=$fields['item_condition']?:'Good';
 $fields['service_state']=$fields['service_state']?:'Available';
 if(!in_array($fields['item_condition'],['New','Good','Fair','Poor'],true)||!in_array($fields['service_state'],['Available','Under maintenance','Damaged','Lost','Pending inspection'],true))respond(['error'=>'Invalid equipment condition or status'],422);
 $db->beginTransaction();
 if($edit){
  $q=$db->prepare("SELECT * FROM equipment WHERE id=? AND service_state <> 'Archived' FOR UPDATE");
  $q->execute([$input['id']??0]);$item=$q->fetch();
  if(!$item)respond(['error'=>'Asset not found'],404);
  $id=$item['id'];
  $q=$db->prepare("UPDATE equipment SET status=IF(status='Maintenance','Available',status),brand=?,model=?,serial_number=?,storage_location=?,item_condition=?,service_state=?,rental_rate=COALESCE(?,rental_rate) WHERE id=?");
  $q->execute([...array_values($fields),$rate,$id]);
 }else{
  $category=schoolField($input,'category',50);
  $policy=schoolCatalog()[$category]??null;
  $name=schoolField($input,'name',100);
  if(!$name||!$category)respond(['error'=>'Enter an equipment name and category'],422);
  $asset=strtoupper(schoolField($input,'asset_id',40))?:'PV-'.($policy[0]??'EQ').'-'.strtoupper(bin2hex(random_bytes(4)));
  if(!preg_match('/^[A-Z0-9_-]+$/D',$asset))respond(['error'=>'Use letters, numbers, hyphens or underscores for the asset ID'],422);
  // Historical loans are linked by name. Keep the asset tag in this immutable key.
  $key="$name · $asset";
  $q=$db->prepare('INSERT INTO equipment (name,category,description,rate,image,asset_id,brand,model,serial_number,storage_location,item_condition,service_state,rental_rate) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
  try{$q->execute([$key,$category,'',0,schoolField($input,'image',1000),$asset,...array_values($fields),$rate??0]);}
  catch(PDOException $e){if(($e->errorInfo[1]??0)===1062)respond(['error'=>'That asset ID is already registered'],409);throw $e;}
  $id=$db->lastInsertId();
 }
 $q=$db->prepare('SELECT * FROM equipment WHERE id=?');$q->execute([$id]);$result=$q->fetch();
 $db->commit();respond($result,$edit?200:201);
}
function checkLoan(PDO $db,array $item,array $dates,?array $approval=null): string {
 $policy=schoolCatalog()[$item['category']]??null;
 if($item['status']!=='Available'||$item['service_state']!=='Available')respond(['error'=>'Equipment is unavailable'],409);
 $days=(int)(new DateTimeImmutable($dates['start']))->diff(new DateTimeImmutable($dates['end']))->days;
 if($policy&&$days>$policy[1])respond(['error'=>$policy[1]?"Maximum duration is {$policy[1]} days":'Return this item on the same class day'],422);
 if($policy&&$policy[0]==='LIB'&&$days<7)respond(['error'=>'Books require at least 7 days'],422);
 if(!$policy&&!$days)respond(['error'=>'Return must be after pickup'],422);
 $supervisor='';
 if($approval!==null&&$policy&&$policy[1]===0){
  $supervisor=schoolField($approval,'supervisor');
  if(!$supervisor)respond(['error'=>'Confirm the supervising faculty member'],422);
 }
 // A class loan holds the calendar day even when pickup and return are equal.
 $q=$db->prepare("SELECT 1 FROM rentals WHERE equipment=? AND status IN ('Active','Due today')
  AND start < GREATEST(?,DATE_ADD(?,INTERVAL 1 DAY)) AND GREATEST(end,DATE_ADD(start,INTERVAL 1 DAY)) > ? LIMIT 1");
 $q->execute([$item['name'],$dates['end'],$dates['start'],$dates['start']]);
 if($q->fetchColumn())respond(['error'=>'Equipment is already reserved for these dates'],409);
 return $supervisor;
}
