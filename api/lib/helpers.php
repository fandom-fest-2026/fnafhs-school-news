<?php
// Funciones auxiliares que en Supabase eran funciones SQL (fnafhs_is_admin, fnafhs_metric, etc.) y utilidades
// comunes para los RPC y los hooks (errores tipo RAISE, argumentos, bloqueos, "insert ... on conflict do nothing").
declare(strict_types=1);

const FN_ADMIN_UID = '56eed30d-24de-41e5-af65-093b9512b1f7';
const FN_GAME_SLUGS = ['consejo-estudiantil', 'equipo-computacion', 'equipo-arte', 'club-ciencias', 'equipo-deportes', 'club-literatura', 'teatro-expresion'];
const FN_REALTIME_TABLES = ['articles', 'comments', 'comment_replies', 'bands', 'band_members', 'band_join_requests', 'department_chat_messages'];

/* ---------------------------------------------------------------- errores */

/** Equivalente a RAISE EXCEPTION: mismo mensaje y código que Postgres, con el estado HTTP que daba PostgREST. */
function fn_raise(string $msg, string $code = 'P0001'): never {
    $status = 400;
    if ($code === '42501' || str_starts_with($code, '28')) $status = 403;
    throw new ApiError($msg, $status, $code);
}

/** 42501 (permiso): PostgREST respondía 401 si no había sesión y 403 si la había. */
function fn_raise_perm(string $msg, ?string $uid): never {
    throw new ApiError($msg, $uid === null ? 401 : 403, '42501');
}

/* ---------------------------------------------------------------- argumentos de RPC */

function fn_missing_arg(string $name): never {
    throw new ApiError("Falta el parámetro $name.", 404, 'PGRST202');
}

/** Texto (como el cast a text de PostgREST). $default se usa si el parámetro no vino (no si vino null). */
function fn_arg_text(array $a, string $name, bool $required = true, ?string $default = null): ?string {
    if (!array_key_exists($name, $a)) { if ($required) fn_missing_arg($name); return $default; }
    $v = $a[$name];
    if ($v === null) return null;
    if (is_bool($v)) return $v ? 'true' : 'false';
    if (is_array($v)) return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    return (string)$v;
}

function fn_arg_int(array $a, string $name, bool $required = true, ?int $default = null): ?int {
    if (!array_key_exists($name, $a)) { if ($required) fn_missing_arg($name); return $default; }
    return fn_to_int($a[$name]);
}

/** Cast a integer de Postgres: acepta enteros y texto entero; lo demás es 22P02; fuera de rango 22003. */
function fn_to_int($v): ?int {
    if ($v === null) return null;
    if (is_int($v)) $s = (string)$v;
    elseif (is_float($v) && floor($v) == $v) $s = sprintf('%.0f', $v);
    elseif (is_string($v) && preg_match('/^\s*[+-]?\d+\s*$/', $v)) $s = trim($v);
    else throw new ApiError('invalid input syntax for type integer: "' . (is_scalar($v) ? (string)$v : json_encode($v)) . '"', 400, '22P02');
    if ((float)$s > 2147483647 || (float)$s < -2147483648) throw new ApiError('integer out of range', 400, '22003');
    return (int)$s;
}

function fn_arg_bool(array $a, string $name, bool $required = true, ?bool $default = null): ?bool {
    if (!array_key_exists($name, $a)) { if ($required) fn_missing_arg($name); return $default; }
    $v = $a[$name];
    if ($v === null) return null;
    if (is_bool($v)) return $v;
    if (is_int($v)) return $v !== 0;
    if (is_string($v)) {
        $s = strtolower(trim($v));
        if (in_array($s, ['t', 'true', 'y', 'yes', 'on', '1'], true)) return true;
        if (in_array($s, ['f', 'false', 'n', 'no', 'off', '0'], true)) return false;
    }
    throw new ApiError('invalid input syntax for type boolean: "' . (is_scalar($v) ? (string)$v : '') . '"', 400, '22P02');
}

function fn_arg_uuid(array $a, string $name, bool $required = true, ?string $default = null): ?string {
    if (!array_key_exists($name, $a)) { if ($required) fn_missing_arg($name); return $default; }
    return fn_to_uuid($a[$name]);
}

function fn_to_uuid($v): ?string {
    if ($v === null) return null;
    $s = is_scalar($v) ? trim((string)$v) : '';
    $h = strtolower(str_replace(['-', '{', '}'], '', $s));
    if (!preg_match('/^[0-9a-f]{32}$/', $h)) throw new ApiError('invalid input syntax for type uuid: "' . $s . '"', 400, '22P02');
    return substr($h, 0, 8) . '-' . substr($h, 8, 4) . '-' . substr($h, 12, 4) . '-' . substr($h, 16, 4) . '-' . substr($h, 20);
}

/** timestamptz: devuelve formato MySQL en UTC ('Y-m-d H:i:s.u'). */
function fn_arg_ts(array $a, string $name, bool $required = true): ?string {
    if (!array_key_exists($name, $a)) { if ($required) fn_missing_arg($name); return null; }
    $v = $a[$name];
    if ($v === null) return null;
    try { $d = new DateTimeImmutable((string)$v, new DateTimeZone('UTC')); }
    catch (Exception $e) { throw new ApiError('invalid input syntax for type timestamp with time zone: "' . $v . '"', 400, '22007'); }
    return $d->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s.u');
}

/* ---------------------------------------------------------------- fechas */

/** now() como texto ISO (para pasar a sys_insert/sys_update_where, que esperan formato cliente). */
function fn_now_iso(): string { return iso_ts(now_utc()); }

/** Fecha de hoy en UTC (current_date en Supabase, cuya zona es UTC). */
function fn_utc_date(int $plusDays = 0): string { return gmdate('Y-m-d', time() + $plusDays * 86400); }

/** (now() AT TIME ZONE 'America/Lima')::date */
function fn_lima_date(): string { return (new DateTimeImmutable('now', new DateTimeZone('America/Lima')))->format('Y-m-d'); }

/** date_trunc('week', now() AT TIME ZONE 'America/Lima')::date  (lunes) */
function fn_lima_week_start(): string {
    $d = new DateTimeImmutable('now', new DateTimeZone('America/Lima'));
    $dow = (int)$d->format('N'); // 1 = lunes
    return $d->modify('-' . ($dow - 1) . ' days')->format('Y-m-d');
}

/** Resta segundos/días a now() en formato MySQL UTC. */
function fn_utc_ago(int $seconds): string {
    $t = microtime(true) - $seconds;
    return gmdate('Y-m-d H:i:s', (int)floor($t)) . '.' . sprintf('%06d', (int)(fmod($t, 1) * 1e6));
}

/* ---------------------------------------------------------------- formato de salida */

/** Convierte una fila de RETURNS TABLE / SETOF al JSON de PostgREST. $types: col => int|bool|ts|json|float|text */
function fn_out_row(array $row, array $types): array {
    $out = [];
    foreach ($types as $c => $ty) {
        $v = $row[$c] ?? null;
        if ($v !== null) {
            switch ($ty) {
                case 'int': $v = (int)$v; break;
                case 'float': $v = (float)$v; break;
                case 'bool': $v = (bool)(int)$v; break;
                case 'ts': $v = iso_ts((string)$v); break;
                case 'json': $v = is_string($v) ? json_decode($v, true) : $v; break;
                default: $v = (string)$v;
            }
        }
        $out[$c] = $v;
    }
    return $out;
}

/* ---------------------------------------------------------------- escritura */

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

/* ---------------------------------------------------------------- bloqueos */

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

/* ---------------------------------------------------------------- funciones SQL de Supabase */

/** fnafhs_is_admin(): rol admin o el usuario fijo del dueño. */
function fn_is_admin(?string $uid): bool {
    if ($uid === null) return false;
    if ($uid === FN_ADMIN_UID) return true;
    return (bool)q_val("SELECT 1 FROM profiles WHERE id = ? AND role = 'admin'", [$uid]);
}

/** fnafhs_is_community_admin() y fnafhs_dept_is_admin(): solo el rol admin. */
function fn_is_community_admin(?string $uid): bool {
    if ($uid === null) return false;
    return (bool)q_val("SELECT 1 FROM profiles WHERE id = ? AND role = 'admin'", [$uid]);
}
function fn_dept_is_admin(?string $uid): bool { return fn_is_community_admin($uid); }

/** fnafhs_dept_is_member(dept) y fnafhs_is_department_member(dept). */
function fn_dept_is_member(?string $departmentId, ?string $uid): bool {
    if ($uid === null || $departmentId === null) return false;
    return (bool)q_val("SELECT 1 FROM department_members WHERE department_id = ? AND user_id = ? AND status = 'active'", [$departmentId, $uid]);
}
function fn_is_department_member(?string $departmentId, ?string $uid): bool { return fn_dept_is_member($departmentId, $uid); }

/** fnafhs_department_role(dept, roles[]). */
function fn_department_role(?string $departmentId, array $roles, ?string $uid): bool {
    if ($uid === null || $departmentId === null || !$roles) return false;
    $in = implode(',', array_fill(0, count($roles), '?'));
    return (bool)q_val("SELECT 1 FROM department_members WHERE department_id = ? AND user_id = ? AND status = 'active' AND role IN ($in)",
        array_merge([$departmentId, $uid], array_values($roles)));
}

/** fnafhs_dept_can_view(dept). */
function fn_dept_can_view(?string $departmentId, ?string $uid): bool {
    if ($uid === null || $departmentId === null) return false;
    if (!q_val('SELECT 1 FROM departments WHERE id = ?', [$departmentId])) return false;
    return fn_dept_is_admin($uid) || fn_dept_is_member($departmentId, $uid);
}

/** fnafhs_can_manage_department(dept): admin, presidente o vicepresidente. */
function fn_can_manage_department(?string $departmentId, ?string $uid): bool {
    return fn_is_admin($uid) || fn_department_role($departmentId, ['president', 'vice_president'], $uid);
}

/** fnafhs_grant_automatic_badge(user, key). */
function fn_grant_automatic_badge(?string $userId, ?string $badgeKey): void {
    if ($userId === null || $badgeKey === null) return;
    if (!in_array($badgeKey, ['first_article', 'seven_day_checkin', 'community_voice', 'fanart_creator'], true)) return;
    fn_insert_ignore('fnafhs_user_badges', ['user_id' => $userId, 'badge_key' => $badgeKey, 'awarded_by' => null]);
}

/** fnafhs_metric(user, metric). */
function fn_metric(?string $user, ?string $metric): int {
    $sql = match ($metric) {
        'articles' => "SELECT COUNT(*) FROM articles WHERE author_id = ? AND status = 'published'",
        'fanarts' => "SELECT COUNT(*) FROM fnafhs_fanart_entries WHERE author_id = ? AND status = 'approved'",
        'checkins' => 'SELECT COUNT(*) FROM fnafhs_checkins WHERE user_id = ?',
        'poll_votes' => 'SELECT COUNT(*) FROM fnafhs_poll_votes WHERE user_id = ?',
        'comments' => 'SELECT COUNT(*) FROM comments WHERE author_id = ?',
        'badges' => 'SELECT COUNT(*) FROM fnafhs_user_badges WHERE user_id = ?',
        'dept_xp' => 'SELECT COALESCE(SUM(xp), 0) FROM department_game_progress WHERE user_id = ?',
        default => null,
    };
    if ($sql === null) return 0;
    $n = (int)q_val($sql, [$user]);
    if ($n > 2147483647) throw new ApiError('integer out of range', 400, '22003');
    return $n;
}

/** fnafhs_progress(p_user): null si no hay usuario; métricas y misiones reclamadas solo para uno mismo. */
function fn_progress(?string $user, ?string $uid): ?array {
    $v = $user ?? $uid;
    if ($v === null) return null;
    $r = [
        'dept_xp' => fn_metric($v, 'dept_xp'),
        'mission_xp' => (int)q_val('SELECT COALESCE(SUM(xp), 0) FROM fnafhs_mission_claims WHERE user_id = ?', [$v]),
    ];
    if ($uid !== null && $v === $uid) {
        $r['metrics'] = [];
        foreach (['articles', 'fanarts', 'checkins', 'poll_votes', 'comments', 'badges', 'dept_xp'] as $m) $r['metrics'][$m] = fn_metric($v, $m);
        $r['claimed'] = array_map('strval', q('SELECT mission_key FROM fnafhs_mission_claims WHERE user_id = ?', [$v])->fetchAll(PDO::FETCH_COLUMN));
    }
    return $r;
}

/** rol_limpiar(): borra mensajes de rol de más de 90 días y asistencias viejas (lo usaba una tarea programada). */
function fn_rol_limpiar(): void {
    fn_exec('DELETE FROM rol_posts WHERE created_at < ?', [fn_utc_ago(90 * 86400)]);
    fn_exec('DELETE FROM rol_attendance WHERE day < ?', [fn_utc_date(-90)]);
}

/** is_christmas_test_user(). */
function fn_is_christmas_test_user(?string $uid): bool {
    if ($uid === null) return false;
    $t = q_one('SELECT test_user_id FROM christmas_secret WHERE id = 1');
    return $t !== null && $t['test_user_id'] !== null && $t['test_user_id'] === $uid;
}

/** Ejecuta otro RPC desde PHP (p. ej. record_department_roleplay_result llama a submit_game_score). */
function fn_call_rpc(string $name, array $args, ?string $uid) {
    if (!preg_match('/^[a-z0-9_]+$/', $name)) throw new ApiError('RPC inválido.', 404, 'PGRST202');
    $fn = require dirname(__DIR__) . '/rpc/' . $name . '.php';
    return $fn($args, $uid);
}

/** trim()/btrim() de Postgres: solo quita espacios. */
function fn_btrim(?string $s): ?string { return $s === null ? null : trim($s, ' '); }

/** nullif(trim(coalesce(x,'')), '') */
function fn_nullif_trim(?string $s): ?string {
    $t = trim($s ?? '', ' ');
    return $t === '' ? null : $t;
}
