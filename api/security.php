<?php
declare(strict_types=1);

// Keep the existing storage format: base64(12-byte nonce + 16-byte tag + ciphertext).
// GCM authenticates the encrypted value; account authentication and permissions
// are enforced separately by the API's session and role checks.
function fieldEncryptionKey(): string {
 global $config;
 $hex=$config['encryption_key']??null;
 if(!is_string($hex)||strlen($hex)!==64||!ctype_xdigit($hex))throw new RuntimeException('Invalid encryption key');
 $key=hex2bin($hex);
 if($key===false||strlen($key)!==32)throw new RuntimeException('Invalid encryption key');
 return $key;
}

function encryptField(string $text): string {
 $key=fieldEncryptionKey();
 $nonce=random_bytes(12);
 $cipher=openssl_encrypt($text,'aes-256-gcm',$key,OPENSSL_RAW_DATA,$nonce,$tag,'',16);
 if($cipher===false||strlen($tag)!==16)throw new RuntimeException('Encryption failed');
 return base64_encode($nonce.$tag.$cipher);
}

function decryptField(string $text): string {
 $key=fieldEncryptionKey();
 $data=base64_decode($text,true);
 if($data===false||strlen($data)<28)throw new RuntimeException('Invalid encrypted data');
 $plain=openssl_decrypt(substr($data,28),'aes-256-gcm',$key,OPENSSL_RAW_DATA,substr($data,0,12),substr($data,12,16),'');
 if($plain===false)throw new RuntimeException('Encrypted data failed authentication');
 return $plain;
}
