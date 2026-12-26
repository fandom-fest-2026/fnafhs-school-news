<?php
// Subir, borrar y servir archivos. Reemplaza a Supabase Storage; se sirven por /api/storage/public/<bucket>/<ruta>.
declare(strict_types=1);

function storage_upload(string $bucket, string $path, ?string $uid): array {
    $path = clean_path($bucket, $path);
    if ($uid === null) throw new ApiError('new row violates row-level security policy', 403, 'Unauthorized');
    // Misma regla que en Supabase: solo puedes subir dentro de tu carpeta (la primera carpeta es tu id).
    if (explode('/', $path)[0] !== $uid) throw new ApiError('new row violates row-level security policy', 403, 'Unauthorized');
    $type = strtolower(trim(explode(';', (string)($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
    $data = file_get_contents('php://input');
    if ($data === false || $data === '') throw new ApiError('Archivo vacío.', 400);
    if (strlen($data) > MAX_UPLOAD) throw new ApiError('The object exceeded the maximum allowed size', 413, 'EntityTooLarge');
    // Se mira el contenido real, no solo lo que dice el navegador.
    $real = (new finfo(FILEINFO_MIME_TYPE))->buffer($data) ?: $type;
    if ($real === 'application/octet-stream' || $real === 'text/plain') $real = $type;
    if (!isset(ALLOWED_TYPES[$real])) throw new ApiError("Tipo de archivo no permitido ($real).", 415, 'InvalidMimeType');
    $full = storage_dir() . '/' . $bucket . '/' . $path;
    if (is_file($full) && empty($_GET['upsert'])) throw new ApiError('The resource already exists', 409, 'Duplicate');
    if (!is_dir(dirname($full)) && !mkdir(dirname($full), 0755, true)) throw new ApiError('No se pudo guardar el archivo.', 500);
    if (file_put_contents($full, $data, LOCK_EX) === false) throw new ApiError('No se pudo guardar el archivo.', 500);
    q('INSERT INTO storage_objects (bucket, ruta, owner_id, tipo, tamano, creado) VALUES (?,?,?,?,?,UTC_TIMESTAMP(6))
       ON DUPLICATE KEY UPDATE owner_id = VALUES(owner_id), tipo = VALUES(tipo), tamano = VALUES(tamano), creado = VALUES(creado)',
      [$bucket, $path, $uid, $real, strlen($data)]);
    return ['path' => $path, 'id' => $path, 'fullPath' => "$bucket/$path", 'Key' => "$bucket/$path"];
}

function storage_remove(string $bucket, array $paths, ?string $uid): array {
    if ($uid === null) throw new ApiError('Unauthorized', 403, 'Unauthorized');
    $out = [];
    foreach ($paths as $p) {
        $p = clean_path($bucket, (string)$p);
        if (explode('/', $p)[0] !== $uid) continue;
        $full = storage_dir() . '/' . $bucket . '/' . $p;
        if (is_file($full)) @unlink($full);
        q('DELETE FROM storage_objects WHERE bucket = ? AND ruta = ?', [$bucket, $p]);
        $out[] = ['name' => $p];
    }
    return $out;
}

function storage_serve(string $bucket, string $path): void {
    try { $path = clean_path($bucket, $path); } catch (ApiError $e) { http_response_code(404); exit; }
    $full = storage_dir() . '/' . $bucket . '/' . $path;
    if (!is_file($full)) { http_response_code(404); header('Content-Type: text/plain'); echo 'Not found'; exit; }
    $type = (string)(q_val('SELECT tipo FROM storage_objects WHERE bucket = ? AND ruta = ?', [$bucket, $path]) ?: (new finfo(FILEINFO_MIME_TYPE))->file($full));
    if (!isset(ALLOWED_TYPES[$type])) $type = 'application/octet-stream';
    $size = filesize($full);
    $etag = '"' . md5($path . $size . filemtime($full)) . '"';
    header('Content-Type: ' . $type);
    header('X-Content-Type-Options: nosniff');
    header('Content-Security-Policy: default-src \'none\'; sandbox');
    header('Cache-Control: public, max-age=31536000, immutable');
    header('ETag: ' . $etag);
    header('Accept-Ranges: bytes');
    if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { http_response_code(304); exit; }
    // Rangos para que los videos se puedan adelantar.
    if (preg_match('/^bytes=(\d*)-(\d*)$/', (string)($_SERVER['HTTP_RANGE'] ?? ''), $m)) {
        $start = $m[1] === '' ? max(0, $size - (int)$m[2]) : (int)$m[1];
        $end = ($m[1] !== '' && $m[2] !== '') ? min((int)$m[2], $size - 1) : $size - 1;
        if ($start > $end || $start >= $size) { http_response_code(416); header("Content-Range: bytes */$size"); exit; }
        http_response_code(206);
        header("Content-Range: bytes $start-$end/$size");
        header('Content-Length: ' . ($end - $start + 1));
        $fh = fopen($full, 'rb'); fseek($fh, $start);
        $left = $end - $start + 1;
        while ($left > 0 && !feof($fh)) { $chunk = fread($fh, min(1 << 16, $left)); echo $chunk; $left -= strlen($chunk); }
        fclose($fh); exit;
    }
    header('Content-Length: ' . $size);
    readfile($full);
    exit;
}
