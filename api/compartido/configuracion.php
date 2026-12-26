<?php
// Busca la configuración privada del servidor (clave de la base, correo, carpeta de archivos).
// OJO: las rutas dependen de que este archivo siga en api/compartido/ (dos niveles bajo public_html).
declare(strict_types=1);

/** Carpeta api/ del sitio. */
define('API_DIR', dirname(__DIR__));

function cfg(): array {
    static $cfg = null;
    if ($cfg !== null) return $cfg;
    $candidates = [];
    if (getenv('FNAFHS_CONFIG')) $candidates[] = getenv('FNAFHS_CONFIG');
    // En Hostinger: /home/<usuario>/fnafhs_config.php, fuera de public_html (no se publica ni va al repo).
    if (function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
        $pw = @posix_getpwuid(posix_geteuid());
        if (!empty($pw['dir'])) $candidates[] = $pw['dir'] . '/fnafhs_config.php';
    }
    // Carpeta del sitio en Hostinger (junto a public_html, no se publica): domains/<sitio>/fnafhs_config.php
    $candidates[] = dirname(__DIR__, 3) . '/fnafhs_config.php';
    $candidates[] = dirname(__DIR__, 5) . '/fnafhs_config.php';
    $candidates[] = dirname(__DIR__) . '/config.local.php'; // solo para desarrollo, ignorado por git
    foreach ($candidates as $c) {
        if ($c && is_file($c)) { $cfg = require $c; return $cfg; }
    }
    throw new ApiError('Falta la configuración del servidor (fnafhs_config.php).', 500);
}
