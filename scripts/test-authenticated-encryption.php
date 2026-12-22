<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require __DIR__.'/../api/security.php';
$config=['encryption_key'=>bin2hex(random_bytes(32))];
function check(bool $ok,string $message): void {if(!$ok)throw new RuntimeException($message);echo "PASS: $message\n";}
function rejected(callable $operation,string $message): void {
 try{$operation();}catch(RuntimeException $error){check(true,$message);return;}
 throw new RuntimeException($message);
}
$name='Alexandra Reyes — customer';
$encrypted=encryptField($name);
check(decryptField($encrypted)===$name,'Unicode customer names round-trip');
check(decryptField(encryptField(''))==='','Empty strings round-trip');
check(encryptField($name)!==$encrypted,'Repeated values use different random nonces');
check(!str_contains(base64_decode($encrypted,true),$name),'Stored encrypted values do not contain the plaintext name');
foreach([0=>'nonce',12=>'authentication tag',28=>'ciphertext'] as $offset=>$part){
 $modified=base64_decode($encrypted,true);$modified[$offset]=chr(ord($modified[$offset])^1);
 rejected(fn()=>decryptField(base64_encode($modified)),"Modified $part is rejected");
}
foreach(['not base64!',base64_encode(random_bytes(27)),substr($encrypted,0,-8)] as $invalid)rejected(fn()=>decryptField($invalid),'Malformed or truncated encrypted data is rejected');
$originalKey=$config['encryption_key'];$config['encryption_key']=bin2hex(random_bytes(32));
rejected(fn()=>decryptField($encrypted),'Wrong key cannot decrypt data');
foreach(['',str_repeat('ab',31),str_repeat('zz',32),null] as $key){
 $config['encryption_key']=$key;
 rejected(fn()=>encryptField($name),'Invalid encryption keys are rejected on encryption');
 rejected(fn()=>decryptField($encrypted),'Invalid encryption keys are rejected on decryption');
}
$config['encryption_key']=$originalKey;
// Confirm compatibility with records written before the helper was extracted.
$nonce=random_bytes(12);$cipher=openssl_encrypt($name,'aes-256-gcm',hex2bin($originalKey),OPENSSL_RAW_DATA,$nonce,$tag);
check(decryptField(base64_encode($nonce.$tag.$cipher))===$name,'Existing AES-256-GCM records remain readable');
