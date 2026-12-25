<?php
// Carpeta del servidor donde viven los archivos (FUERA de public_html, así un despliegue no los borra).
declare(strict_types=1);

function storage_dir(): string {
    $d = (string)(cfg()['storage_dir'] ?? '');
    if ($d === '') {
        $home = function_exists('posix_getpwuid') ? (@posix_getpwuid(posix_geteuid())['dir'] ?? '') : '';
        $d = ($home ?: dirname(API_DIR, 2)) . '/fnafhs_storage';
    }
    return rtrim($d, '/');
}
