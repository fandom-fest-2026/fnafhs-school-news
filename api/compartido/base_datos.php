<?php
// Conexión a MySQL/MariaDB y atajos de consulta.
declare(strict_types=1);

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

/** Marca que una tabla cambió (lo usa el "tiempo real" por consulta periódica). */
function touch_table(string $table): void {
    static $done = [];
    if (isset($done[$table])) return;
    $done[$table] = true;
    q('INSERT INTO api_cambios (tabla, version, actualizado) VALUES (?, 1, UTC_TIMESTAMP(6))
       ON DUPLICATE KEY UPDATE version = version + 1, actualizado = UTC_TIMESTAMP(6)', [$table]);
}

const FN_REALTIME_TABLES = ['articles', 'comments', 'comment_replies', 'bands', 'band_members', 'band_join_requests', 'department_chat_messages'];

/**
 * INSERT ... ON CONFLICT DO NOTHING para tablas SIN hooks. $row en formato MySQL. Devuelve true si insertó.
 * Solo ignora llaves duplicadas (los errores de FK o NOT NULL siguen saltando, como en Postgres).
 */
function fn_insert_ignore(string $t, array $row): bool {
    $info = schema()[$t] ?? null;
    if (!$info) throw new ApiError("La tabla $t no existe.", 500);
    $pk = $info['pk'][0] ?? array_key_first($row);
    $cols = array_keys($row);
    $sql = 'INSERT INTO ' . qi($t) . ' (' . implode(',', array_map('qi', $cols)) . ') VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')'
         . ' ON DUPLICATE KEY UPDATE ' . qi($pk) . ' = ' . qi($pk);
    try { $n = q($sql, array_values($row))->rowCount(); }
    catch (PDOException $e) { throw pdo_to_api($e); }
    if ($n === 1 && in_array($t, FN_REALTIME_TABLES, true)) touch_table($t);
    return $n === 1;
}

/** SQL crudo (tablas sin hooks) traduciendo errores de PDO a los de la API. */
function fn_exec(string $sql, array $params = []): int {
    try { return q($sql, $params)->rowCount(); }
    catch (PDOException $e) { throw pdo_to_api($e); }
}

/**
 * Reemplazo de pg_advisory_xact_lock: GET_LOCK con nombre. Los bloqueos de MySQL son de sesión, no de transacción,
 * así que se guardan en $GLOBALS['FN_LOCKS'] para que el router los libere con fn_release_locks() después del
 * COMMIT/ROLLBACK (si no, se liberan al cerrar la conexión al terminar la petición).
 */
function fn_xact_lock(string $name, int $timeout = 10): void {
    $key = 'fnafhs:' . md5($name);
    if (isset($GLOBALS['FN_LOCKS'][$key])) return;
    $ok = q_val('SELECT GET_LOCK(?, ?)', [$key, $timeout]);
    if ((int)$ok !== 1) throw new ApiError('No se pudo obtener el bloqueo, inténtalo otra vez.', 503, '55P03');
    $GLOBALS['FN_LOCKS'][$key] = true;
}

function fn_release_locks(): void {
    foreach (array_keys($GLOBALS['FN_LOCKS'] ?? []) as $key) {
        try { q('SELECT RELEASE_LOCK(?)', [$key]); } catch (Throwable $e) { /* conexión cerrada */ }
    }
    $GLOBALS['FN_LOCKS'] = [];
}
