<?php
// Motor de consultas compatible con lo que usaba la web con supabase-js (select/insert/update/upsert/delete + filtros),
// aplicando las mismas reglas de seguridad (RLS) que tenía Supabase, traducidas a MySQL en policies.php.
declare(strict_types=1);

function policies(): array {
    static $p = null;
    if ($p === null) $p = require __DIR__ . '/policies.php';
    return $p;
}

/** Expresión SQL que combina (OR) las políticas de un comando para el usuario actual. Devuelve '0' si nada aplica. */
function policy_expr(string $table, string $cmd, string $kind, ?string $uid): string {
    if (!empty($GLOBALS['FN_SYSTEM'])) return '1'; // funciones del servidor (SECURITY DEFINER en Supabase)
    $list = policies()[$table][$cmd] ?? [];
    $parts = [];
    foreach ($list as $p) {
        if ($p['who'] === 'auth' && $uid === null) continue;
        if ($p['who'] === 'anon' && $uid !== null) continue;
        $e = $p[$kind] ?? null;
        if ($kind === 'check' && $e === null) $e = $p['using']; // en Postgres, sin WITH CHECK se usa USING
        if ($e === null) continue;
        $parts[] = '(' . $e . ')';
    }
    return $parts ? '(' . implode(' OR ', $parts) . ')' : '0';
}

/** Traduce un filtro [col, op, valor] al SQL con parámetros. */
function filter_sql(string $t, array $f, array &$params): string {
    [$col, $op, $val] = $f + [null, null, null];
    $negate = false;
    if (str_starts_with((string)$op, 'not.')) { $negate = true; $op = substr($op, 4); }
    $c = col_check($t, (string)$col);
    $qc = qi($col);
    switch ($op) {
        case 'eq': $params[] = to_db($val, $c); $s = "$qc = ?"; break;
        case 'neq': $params[] = to_db($val, $c); $s = "$qc <> ?"; break;
        case 'gt': $params[] = to_db($val, $c); $s = "$qc > ?"; break;
        case 'gte': $params[] = to_db($val, $c); $s = "$qc >= ?"; break;
        case 'lt': $params[] = to_db($val, $c); $s = "$qc < ?"; break;
        case 'lte': $params[] = to_db($val, $c); $s = "$qc <= ?"; break;
        case 'like': $params[] = str_replace('*', '%', (string)$val); $s = "$qc LIKE ?"; break;
        case 'ilike': $params[] = mb_strtolower(str_replace('*', '%', (string)$val)); $s = "LOWER($qc) LIKE ?"; break;
        case 'is':
            if ($val === null || $val === 'null') $s = "$qc IS NULL";
            elseif ($val === true || $val === 'true') $s = "$qc = 1";
            elseif ($val === false || $val === 'false') $s = "$qc = 0";
            else throw new ApiError('Valor no válido para is.', 400);
            break;
        case 'in':
            $vals = is_array($val) ? $val : [];
            if (!$vals) { $s = '0'; break; }
            foreach ($vals as $v) $params[] = to_db($v, $c);
            $s = "$qc IN (" . implode(',', array_fill(0, count($vals), '?')) . ')';
            break;
        case 'cs': // contains (arreglos guardados como JSON)
            $params[] = json_encode(is_array($val) ? array_values($val) : [$val], JSON_UNESCAPED_UNICODE);
            $s = "JSON_CONTAINS($qc, ?)";
            break;
        default: throw new ApiError("Operador no soportado: $op", 400);
    }
    return $negate ? "NOT ($s)" : $s;
}

/** Interpreta el texto de .or() de PostgREST: "a.eq.1,b.not.is.null". */
function parse_or(string $t, string $expr, array &$params): string {
    $parts = [];
    foreach (preg_split('/,(?![^(]*\))/', $expr) as $piece) {
        $piece = trim($piece);
        if ($piece === '') continue;
        if (!preg_match('/^([a-zA-Z0-9_]+)\.(not\.)?([a-z]+)\.(.*)$/s', $piece, $m)) throw new ApiError("Filtro or no soportado: $piece", 400);
        $val = $m[4];
        if ($m[3] === 'in') $val = array_map(fn($x) => trim($x, ' "'), explode(',', trim($val, '()')));
        elseif ($val === 'null') $val = null;
        elseif ($val === 'true') $val = true;
        elseif ($val === 'false') $val = false;
        $parts[] = filter_sql($t, [$m[1], $m[2] . $m[3], $val], $params);
    }
    return $parts ? '(' . implode(' OR ', $parts) . ')' : '1';
}

function where_sql(string $t, array $req, array &$params): string {
    $w = [];
    foreach ($req['filters'] ?? [] as $f) $w[] = filter_sql($t, $f, $params);
    foreach ($req['or'] ?? [] as $o) $w[] = parse_or($t, (string)$o, $params);
    return $w ? implode(' AND ', $w) : '1';
}

function select_cols(string $t, $cols): string {
    $cols = trim((string)($cols ?? '*'));
    if ($cols === '' || $cols === '*') return '*';
    $out = [];
    foreach (explode(',', $cols) as $c) {
        $c = trim($c);
        if ($c === '') continue;
        if ($c === '*') return '*';
        if (!preg_match('/^[a-zA-Z0-9_]+$/', $c)) throw new ApiError("Selección no soportada: $c", 400);
        col_check($t, $c);
        $out[] = qi($c);
    }
    return implode(',', $out);
}

function order_sql(string $t, array $req): string {
    $o = [];
    foreach ($req['order'] ?? [] as $ord) {
        $col = (string)($ord[0] ?? '');
        col_check($t, $col);
        $asc = ($ord[1] ?? true) !== false;
        $nullsFirst = $ord[2] ?? null; // Postgres: NULLS LAST en ASC, NULLS FIRST en DESC por defecto
        if ($nullsFirst === null) $nullsFirst = !$asc;
        $o[] = ($nullsFirst ? qi($col) . ' IS NOT NULL' : qi($col) . ' IS NULL') . ', ' . qi($col) . ($asc ? ' ASC' : ' DESC');
    }
    return $o ? ' ORDER BY ' . implode(', ', $o) : '';
}

function run_select(string $t, array $req, ?string $uid): array {
    table_info($t);
    $params = [];
    if (is_view($t)) { $from = view_sql($t, $uid) . ' AS ' . qi($t); $where = where_sql($t, $req, $params); }
    else { $from = qi($t); $where = policy_expr($t, 'SELECT', 'using', $uid) . ' AND ' . where_sql($t, $req, $params); }
    $count = null;
    if (!empty($req['count'])) $count = (int)q_val("SELECT COUNT(*) FROM $from WHERE $where", $params);
    if (!empty($req['head'])) return ['data' => null, 'count' => $count];
    $sql = 'SELECT ' . select_cols($t, $req['columns'] ?? '*') . " FROM $from WHERE $where" . order_sql($t, $req);
    if (isset($req['limit'])) $sql .= ' LIMIT ' . max(0, (int)$req['limit']);
    if (isset($req['offset'])) $sql .= (isset($req['limit']) ? '' : ' LIMIT 18446744073709551615') . ' OFFSET ' . max(0, (int)$req['offset']);
    $rows = array_map(fn($r) => from_db($r, $t), q($sql, $params)->fetchAll());
    return ['data' => $rows, 'count' => $count];
}

function identity_cols(string $t): array {
    $pk = table_info($t)['pk'];
    if (!$pk) throw new ApiError("La tabla $t no tiene llave para editar filas.", 400);
    return $pk;
}

function row_key(string $t, array $row): array {
    $k = [];
    foreach (identity_cols($t) as $c) $k[$c] = $row[$c] ?? null;
    return $k;
}

function key_where(string $t, array $key, array &$params): string {
    $w = [];
    $cols = table_info($t)['cols'];
    foreach ($key as $c => $v) {
        if ($v === null) { $w[] = qi($c) . ' IS NULL'; continue; }
        $w[] = qi($c) . ' = ?'; $params[] = to_db($v, $cols[$c]);
    }
    return implode(' AND ', $w);
}

function fetch_raw(string $t, array $key): ?array {
    $p = [];
    return q_one('SELECT * FROM ' . qi($t) . ' WHERE ' . key_where($t, $key, $p) . ' LIMIT 1', $p);
}

function assert_check(string $t, string $cmd, array $key, ?string $uid): void {
    $p = [];
    $kw = key_where($t, $key, $p);
    $ok = q_val('SELECT 1 FROM ' . qi($t) . " WHERE $kw AND " . policy_expr($t, $cmd, 'check', $uid), $p);
    if (!$ok) throw new ApiError('new row violates row-level security policy for table "' . $t . '"', 403, '42501');
}

/** Valores por defecto que en Postgres eran expresiones (uuid, fechas) para poder devolver la fila insertada. */
function fill_defaults(string $t, array $row): array {
    $info = table_info($t);
    foreach ($info['pk'] ?? [] as $c) {
        $col = $info['cols'][$c];
        if (!array_key_exists($c, $row) && $col['ct'] === 'char(36)') $row[$c] = uuid4();
    }
    return $row;
}

function to_db_row(string $t, array $row): array {
    $info = table_info($t);
    $out = [];
    foreach ($row as $c => $v) {
        if (!isset($info['cols'][$c])) throw new ApiError("Could not find the '$c' column of '$t'", 400, 'PGRST204');
        $out[$c] = to_db($v, $info['cols'][$c]);
    }
    return $out;
}

/** Los hooks reciben y devuelven filas en formato MySQL (como las entrega PDO). */
function do_insert(string $t, array $row, ?string $uid): array {
    $info = table_info($t);
    $row = fill_defaults($t, to_db_row($t, $row));
    hook($t, 'before_insert', $row, null, $uid);
    $cols = []; $params = [];
    foreach ($row as $c => $v) {
        if (!isset($info['cols'][$c])) continue;
        $cols[] = qi($c); $params[] = $v;
    }
    $sql = 'INSERT INTO ' . qi($t) . ($cols ? ' (' . implode(',', $cols) . ') VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')' : ' () VALUES ()');
    try { q($sql, $params); }
    catch (PDOException $e) { throw pdo_to_api($e); }
    foreach ($info['pk'] ?? [] as $c) {
        if (!array_key_exists($c, $row) && $info['cols'][$c]['auto']) $row[$c] = (int)db()->lastInsertId();
    }
    $key = row_key($t, $row);
    assert_check($t, 'INSERT', $key, $uid);
    $new = fetch_raw($t, $key);
    hook($t, 'after_insert', $new, null, $uid);
    touch_table($t);
    return $key;
}

function do_update(string $t, array $key, array $changes, ?string $uid): array {
    $info = table_info($t);
    $old = fetch_raw($t, $key);
    if (!$old) return $key;
    $changes = to_db_row($t, $changes);
    $new = array_merge($old, $changes);
    hook($t, 'before_update', $new, $old, $uid);
    $sets = []; $params = [];
    foreach ($new as $c => $v) {
        if (!isset($info['cols'][$c])) continue;
        if (!array_key_exists($c, $changes) && array_key_exists($c, $old) && (string)$old[$c] === (string)$v && ($old[$c] === null) === ($v === null)) continue;
        $sets[] = qi($c) . ' = ?'; $params[] = $v;
    }
    if ($sets) {
        $kp = [];
        $kw = key_where($t, $key, $kp);
        try { q('UPDATE ' . qi($t) . ' SET ' . implode(',', $sets) . " WHERE $kw", array_merge($params, $kp)); }
        catch (PDOException $e) { throw pdo_to_api($e); }
    }
    $newKey = row_key($t, $new);
    assert_check($t, 'UPDATE', $newKey, $uid);
    $fresh = fetch_raw($t, $newKey) ?? $new;
    hook($t, 'after_update', $fresh, $old, $uid);
    touch_table($t);
    return $newKey;
}

function do_delete(string $t, array $key, ?string $uid): ?array {
    $old = fetch_raw($t, $key);
    if (!$old) return null;
    hook($t, 'before_delete', $old, $old, $uid);
    $p = [];
    try { q('DELETE FROM ' . qi($t) . ' WHERE ' . key_where($t, $key, $p), $p); }
    catch (PDOException $e) { throw pdo_to_api($e); }
    hook($t, 'after_delete', $old, $old, $uid);
    touch_table($t);
    return from_db($old, $t);
}

function pdo_to_api(PDOException $e): ApiError {
    $info = $e->errorInfo ?? [];
    $code = (int)($info[1] ?? 0);
    if ($code === 1062) return new ApiError('duplicate key value violates unique constraint', 409, '23505');
    if ($code === 1452 || $code === 1451) return new ApiError('violates foreign key constraint', 409, '23503');
    if ($code === 1048 || $code === 1364) return new ApiError('null value violates not-null constraint', 400, '23502');
    if ($code === 1406) return new ApiError('value too long', 400, '22001');
    error_log('[fnafhs api] ' . $e->getMessage());
    return new ApiError('Error de base de datos.', 500);
}

function rows_for_return(string $t, array $keys, $columns, ?string $uid): array {
    $out = [];
    $sel = select_cols($t, $columns ?? '*');
    $pol = policy_expr($t, 'SELECT', 'using', $uid);
    foreach ($keys as $k) {
        $p = [];
        $r = q_one("SELECT $sel FROM " . qi($t) . ' WHERE ' . key_where($t, $k, $p) . " AND $pol", $p);
        if ($r) $out[] = from_db($r, $t);
    }
    return $out;
}

/** Punto de entrada: ejecuta una petición del cliente (la forma la arma api/fnafhs-db.js). */
function run_query(array $req, ?string $uid): array {
    $t = (string)($req['table'] ?? '');
    $m = (string)($req['method'] ?? 'select');
    table_info($t);
    if ($m === 'select') return run_select($t, $req, $uid);
    if (is_view($t)) throw new ApiError("No se puede escribir en la vista $t.", 400, '55000');

    $pdo = db();
    $pdo->beginTransaction();
    try {
        $keys = [];
        $deleted = [];
        if ($m === 'insert' || $m === 'upsert') {
            $rows = $req['values'] ?? [];
            if (!$rows || array_keys($rows) !== range(0, count($rows) - 1)) $rows = [$rows];
            $conflict = $req['onConflict'] ?? null;
            $conflictCols = $conflict ? array_map('trim', explode(',', (string)$conflict)) : identity_cols($t);
            foreach ($rows as $row) {
                if (!is_array($row)) throw new ApiError('Fila inválida.', 400);
                if ($m === 'upsert') {
                    $ck = [];
                    foreach ($conflictCols as $c) { col_check($t, $c); $ck[$c] = $row[$c] ?? null; }
                    $p = [];
                    $existing = (!in_array(null, $ck, true)) ? q_one('SELECT * FROM ' . qi($t) . ' WHERE ' . key_where($t, $ck, $p) . ' LIMIT 1', $p) : null;
                    if ($existing) {
                        if (!empty($req['ignoreDuplicates'])) continue;
                        $key = row_key($t, $existing);
                        $p2 = [];
                        $okUse = q_val('SELECT 1 FROM ' . qi($t) . ' WHERE ' . key_where($t, $key, $p2) . ' AND ' . policy_expr($t, 'UPDATE', 'using', $uid), $p2);
                        if (!$okUse) throw new ApiError('new row violates row-level security policy (USING expression) for table "' . $t . '"', 403, '42501');
                        $keys[] = do_update($t, $key, $row, $uid);
                        continue;
                    }
                }
                $keys[] = do_insert($t, $row, $uid);
            }
        } elseif ($m === 'update' || $m === 'delete') {
            $params = [];
            $cmd = strtoupper($m);
            $where = policy_expr($t, $cmd, 'using', $uid) . ' AND ' . where_sql($t, $req, $params);
            if (empty($req['filters']) && empty($req['or'])) throw new ApiError("$m requiere un filtro.", 400, '21000');
            $targets = q('SELECT * FROM ' . qi($t) . " WHERE $where", $params)->fetchAll();
            foreach ($targets as $r) {
                $key = row_key($t, $r);
                if ($m === 'update') $keys[] = do_update($t, $key, (array)($req['values'] ?? []), $uid);
                else { $d = do_delete($t, $key, $uid); if ($d) $deleted[] = $d; }
            }
        } else {
            throw new ApiError("Método no soportado: $m", 400);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
    if (!array_key_exists('returning', $req) || $req['returning'] === null) return ['data' => null, 'count' => null];
    if ($m === 'delete') return ['data' => $deleted, 'count' => null];
    return ['data' => rows_for_return($t, $keys, $req['returning'], $uid), 'count' => null];
}

/** Ejecuta $fn sin reglas de permisos (como las funciones SECURITY DEFINER de Supabase). Los hooks sí corren. */
function as_system(callable $fn) {
    $prev = $GLOBALS['FN_SYSTEM'] ?? false;
    $GLOBALS['FN_SYSTEM'] = true;
    try { return $fn(); } finally { $GLOBALS['FN_SYSTEM'] = $prev; }
}

/** Atajos para usar dentro de funciones del servidor: insertan/actualizan/borran pasando por los hooks (equivalentes a triggers). */
function sys_insert(string $t, array $row, ?string $uid = null): array {
    return as_system(fn() => do_insert($t, $row, $uid));
}
function sys_update_where(string $t, array $where, array $changes, ?string $uid = null): int {
    return as_system(function () use ($t, $where, $changes, $uid) {
        $p = []; $w = [];
        $cols = table_info($t)['cols'];
        foreach ($where as $c => $v) { col_check($t, $c); if ($v === null) $w[] = qi($c) . ' IS NULL'; else { $w[] = qi($c) . ' = ?'; $p[] = to_db($v, $cols[$c]); } }
        $rows = q('SELECT * FROM ' . qi($t) . ' WHERE ' . ($w ? implode(' AND ', $w) : '1'), $p)->fetchAll();
        foreach ($rows as $r) do_update($t, row_key($t, $r), $changes, $uid);
        return count($rows);
    });
}
function sys_delete_where(string $t, array $where, ?string $uid = null): int {
    return as_system(function () use ($t, $where, $uid) {
        $p = []; $w = [];
        $cols = table_info($t)['cols'];
        foreach ($where as $c => $v) { col_check($t, $c); if ($v === null) $w[] = qi($c) . ' IS NULL'; else { $w[] = qi($c) . ' = ?'; $p[] = to_db($v, $cols[$c]); } }
        if (!$w) throw new ApiError('delete sin filtro', 500);
        $rows = q('SELECT * FROM ' . qi($t) . ' WHERE ' . implode(' AND ', $w), $p)->fetchAll();
        foreach ($rows as $r) do_delete($t, row_key($t, $r), $uid);
        return count($rows);
    });
}
