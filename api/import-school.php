<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

$config = require __DIR__.'/config.local.php';
$catalog = json_decode(file_get_contents(__DIR__.'/../database/school.json'), true, 512, JSON_THROW_ON_ERROR);
$rates = json_decode(file_get_contents(__DIR__.'/../database/school-rates.json'), true, 512, JSON_THROW_ON_ERROR);
$db = new PDO('mysql:host='.$config['host'].';dbname='.$config['database'].';charset=utf8mb4',
    $config['user'], $config['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$find = $db->prepare('SELECT asset_id,name,category FROM equipment WHERE asset_id=? OR name=?');
// Leave image empty so EquipmentImage uses the local template illustration.
$insert = $db->prepare("INSERT INTO equipment
    (asset_id,name,category,description,rate,image,status,service_state,item_condition,rental_rate)
    VALUES (?,?,?,'',0,'','Available','Available','Good',?)");
$added = $skipped = 0;
$db->beginTransaction();
try {
    foreach ($catalog as $category => $group) {
        foreach (array_slice($group, 3) as $index => $template) {
            // Match the tags and loan keys in src/School.jsx.
            $tag = sprintf('PV-%s-%03d', $group[0], $index + 1);
            $name = "$template · $tag";
            $find->execute([$tag, $name]);
            $matches = $find->fetchAll(PDO::FETCH_ASSOC);
            if ($matches) {
                if ($matches !== [['asset_id'=>$tag, 'name'=>$name, 'category'=>$category]]) {
                    throw new RuntimeException("Conflicting existing asset for $tag. Import cancelled.");
                }
                ++$skipped;
                continue;
            }
            $insert->execute([$tag, $name, $category, $rates[$template] ?? 0]);
            ++$added;
        }
    }
    $db->commit();
    echo "Added $added units, skipped $skipped existing units across ".count($catalog)." categories.\n";
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    throw $error;
}
