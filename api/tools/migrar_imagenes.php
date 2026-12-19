<?php
// Copia al hosting las imágenes que hoy están en Supabase Storage y cambia sus enlaces en la base.
// Uso (solo por SSH, nunca desde el navegador):
//   php api/tools/migrar_imagenes.php --probar     -> solo muestra qué haría
//   php api/tools/migrar_imagenes.php              -> copia y actualiza
// No borra nada en Supabase. Si se corre dos veces, salta lo que ya está copiado.
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/schema.php';
require __DIR__ . '/../lib/storage.php';

const PREFIX = 'https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/';
const NEW_BASE = '/api/storage/public/';
$dry = in_array('--probar', $argv, true);

// 1) Buscar todas las columnas de texto que tengan enlaces a Supabase Storage.
$cols = q("SELECT TABLE_NAME t, COLUMN_NAME c FROM information_schema.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','json')")->fetchAll();
$found = []; $where = [];
foreach ($cols as $col) {
    $rows = q('SELECT ' . qi($col['c']) . ' v FROM ' . qi($col['t']) . ' WHERE ' . qi($col['c']) . ' LIKE ?', ['%' . PREFIX . '%'])->fetchAll();
    if (!$rows) continue;
    $where[] = $col;
    foreach ($rows as $r) {
        preg_match_all('#' . preg_quote(PREFIX, '#') . '([a-z0-9\-]+)/([A-Za-z0-9._\-/%]+)#', (string)$r['v'], $m, PREG_SET_ORDER);
        foreach ($m as $x) $found[$x[1] . '/' . rawurldecode($x[2])] = [$x[1], rawurldecode($x[2]), $x[0]];
    }
}
printf("Columnas con enlaces: %d | archivos distintos: %d\n", count($where), count($found));

// 2) Descargar cada archivo a la carpeta de archivos del servidor.
$ok = 0; $fail = [];
foreach ($found as [$bucket, $path, $url]) {
    $dest = storage_dir() . '/' . $bucket . '/' . $path;
    if (is_file($dest) && filesize($dest) > 0) { $ok++; continue; }
    if ($dry) { echo "copiaría: $bucket/$path\n"; continue; }
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 120]);
    $data = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $type = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
    curl_close($ch);
    if ($code !== 200 || $data === false || $data === '') { $fail[] = "$bucket/$path (HTTP $code)"; continue; }
    if (!is_dir(dirname($dest))) mkdir(dirname($dest), 0755, true);
    file_put_contents($dest, $data);
    $real = (new finfo(FILEINFO_MIME_TYPE))->buffer($data) ?: explode(';', $type)[0];
    $owner = preg_match('/^[0-9a-f\-]{36}$/', explode('/', $path)[0]) ? explode('/', $path)[0] : null;
    q('INSERT INTO storage_objects (bucket, ruta, owner_id, tipo, tamano, creado) VALUES (?,?,?,?,?,UTC_TIMESTAMP(6))
       ON DUPLICATE KEY UPDATE tipo = VALUES(tipo), tamano = VALUES(tamano)', [$bucket, $path, $owner, $real, strlen($data)]);
    $ok++;
}
printf("Copiados o ya presentes: %d | con error: %d\n", $ok, count($fail));
foreach ($fail as $f) echo "  error: $f\n";

// 3) Cambiar los enlaces en la base (solo si todo se copió bien).
if ($dry) { echo "Modo prueba: no se cambió nada.\n"; exit; }
if ($fail) { echo "Hay archivos con error: no se cambian los enlaces. Revisa y vuelve a correr.\n"; exit(1); }
$changed = 0;
foreach ($where as $col) {
    $n = q('UPDATE ' . qi($col['t']) . ' SET ' . qi($col['c']) . ' = REPLACE(' . qi($col['c']) . ', ?, ?) WHERE ' . qi($col['c']) . ' LIKE ?',
           [PREFIX, NEW_BASE, '%' . PREFIX . '%'])->rowCount();
    printf("  %s.%s: %d filas\n", $col['t'], $col['c'], $n);
    $changed += $n;
}
echo "Enlaces actualizados: $changed\n";
