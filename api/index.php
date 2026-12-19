<?php
// Entrada única de la API: /api/<ruta>. Reemplaza a Supabase (datos, funciones, sesión, archivos y "tiempo real").
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/schema.php';
require __DIR__ . '/lib/query.php';
require __DIR__ . '/lib/helpers.php';
require __DIR__ . '/lib/hooks.php';
require __DIR__ . '/lib/auth.php';
require __DIR__ . '/lib/storage.php';

ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');

function route_path(): string {
    $uri = parse_url((string)($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/';
    $pos = strpos($uri, '/api/');
    $p = $pos === false ? '' : substr($uri, $pos + 5);
    return rawurldecode(trim($p, '/'));
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = route_path();

try {
    // Archivos públicos (imágenes, videos).
    if (preg_match('#^storage/public/([a-z0-9\-]+)/(.+)$#', $path, $m) && ($method === 'GET' || $method === 'HEAD')) {
        storage_serve($m[1], $m[2]);
    }

    $uid = current_uid();
    db_set_uid($uid);

    if ($method === 'POST' && $path === 'query') {
        json_out(run_query(json_input(), $uid));
    } elseif ($method === 'POST' && preg_match('#^rpc/([a-z0-9_]+)$#', $path, $m)) {
        $file = __DIR__ . '/rpc/' . $m[1] . '.php';
        if (!is_file($file)) throw new ApiError("Could not find the function public.{$m[1]}", 404, 'PGRST202');
        $fn = require $file;
        $pdo = db();
        $pdo->beginTransaction();
        try {
            $res = $fn(json_input(), $uid);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        } finally {
            fn_release_locks();
        }
        json_out($res);
    } elseif ($method === 'POST' && $path === 'auth/signin') {
        json_out(auth_signin(json_input()));
    } elseif ($method === 'POST' && $path === 'auth/signup') {
        json_out(auth_signup(json_input()));
    } elseif ($method === 'GET' && $path === 'auth/user') {
        json_out(auth_get_user());
    } elseif ($method === 'POST' && $path === 'auth/user') {
        json_out(auth_update_user(json_input()));
    } elseif ($method === 'POST' && $path === 'auth/recover') {
        json_out(auth_recover(json_input()));
    } elseif ($method === 'POST' && $path === 'auth/verify') {
        json_out(auth_verify_recovery(json_input()));
    } elseif ($method === 'POST' && preg_match('#^storage/object/([a-z0-9\-]+)/(.+)$#', $path, $m)) {
        json_out(storage_upload($m[1], $m[2], $uid));
    } elseif ($method === 'POST' && preg_match('#^storage/remove/([a-z0-9\-]+)$#', $path, $m)) {
        json_out(storage_remove($m[1], (array)(json_input()['paths'] ?? []), $uid));
    } elseif ($method === 'GET' && $path === 'changes') {
        // "Tiempo real": el navegador pregunta cada pocos segundos qué tablas cambiaron.
        $rows = q('SELECT tabla, version FROM api_cambios')->fetchAll();
        $out = [];
        foreach ($rows as $r) $out[$r['tabla']] = (int)$r['version'];
        json_out(['versions' => (object)$out]);
    } elseif ($method === 'GET' && $path === 'health') {
        json_out(['ok' => true, 'db' => (bool)q_val('SELECT 1')]);
    } else {
        throw new ApiError('Ruta no encontrada.', 404);
    }
} catch (ApiError $e) {
    json_out(['message' => $e->getMessage(), 'code' => $e->codeName, 'error' => $e->codeName, 'status' => $e->status], $e->status);
} catch (PDOException $e) {
    $a = pdo_to_api($e);
    json_out(['message' => $a->getMessage(), 'code' => $a->codeName, 'status' => $a->status], $a->status);
} catch (Throwable $e) {
    error_log('[fnafhs api] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    json_out(['message' => 'Error interno del servidor.', 'code' => 'internal', 'status' => 500], 500);
}
