<?php
// Núcleo de la API de FNAFHS School News (reemplazo de Supabase con MySQL/MariaDB).
declare(strict_types=1);

final class ApiError extends Exception {
    public int $status;
    public ?string $codeName;
    public function __construct(string $message, int $status = 400, ?string $codeName = null) {
        parent::__construct($message);
        $this->status = $status;
        $this->codeName = $codeName;
    }
}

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

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $c = cfg()['db'];
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'] ?? '127.0.0.1', $c['port'] ?? 3306, $c['name']);
    $pdo = new PDO($dsn, $c['user'], $c['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_STRINGIFY_FETCHES => false,
    ]);
    $pdo->exec("SET time_zone='+00:00', NAMES utf8mb4 COLLATE utf8mb4_bin");
    return $pdo;
}

/** Fija el usuario actual para las políticas (variable @uid de la conexión). */
function db_set_uid(?string $uid): void {
    db()->prepare('SET @uid = ?')->execute([$uid]);
}

function q(string $sql, array $params = []): PDOStatement {
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}
function q_one(string $sql, array $params = []): ?array {
    $r = q($sql, $params)->fetch();
    return $r === false ? null : $r;
}
function q_val(string $sql, array $params = []) {
    $r = q($sql, $params)->fetchColumn();
    return $r === false ? null : $r;
}

function uuid4(): string {
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
    $h = bin2hex($b);
    return substr($h, 0, 8) . '-' . substr($h, 8, 4) . '-' . substr($h, 12, 4) . '-' . substr($h, 16, 4) . '-' . substr($h, 20);
}

function now_utc(): string { return gmdate('Y-m-d H:i:s') . '.' . sprintf('%06d', (int)(fmod(microtime(true), 1) * 1e6)); }

/** Marca que una tabla cambió (lo usa el "tiempo real" por consulta periódica). */
function touch_table(string $table): void {
    static $done = [];
    if (isset($done[$table])) return;
    $done[$table] = true;
    q('INSERT INTO api_cambios (tabla, version, actualizado) VALUES (?, 1, UTC_TIMESTAMP(6))
       ON DUPLICATE KEY UPDATE version = version + 1, actualizado = UTC_TIMESTAMP(6)', [$table]);
}

function json_input(): array {
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return [];
    $d = json_decode($raw, true);
    if (!is_array($d)) throw new ApiError('JSON inválido.', 400);
    return $d;
}

function json_out($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
}
