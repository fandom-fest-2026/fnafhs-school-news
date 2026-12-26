<?php
// Lee la estructura de las tablas (columnas, tipos, llaves) desde information_schema y la guarda en caché por petición.
declare(strict_types=1);

/** Tablas internas: no se pueden consultar desde /api/query. */
const HIDDEN_TABLES = ['usuarios', 'api_cambios', 'api_intentos', 'storage_objects'];

function schema(): array {
    static $s = null;
    if ($s !== null) return $s;
    $s = [];
    $rows = q("SELECT TABLE_NAME t, COLUMN_NAME c, DATA_TYPE dt, COLUMN_TYPE ct, IS_NULLABLE n, COLUMN_KEY k, EXTRA x
               FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME, ORDINAL_POSITION")->fetchAll();
    foreach ($rows as $r) {
        $s[$r['t']]['cols'][$r['c']] = ['dt' => strtolower($r['dt']), 'ct' => strtolower($r['ct']), 'auto' => str_contains($r['x'], 'auto_increment')];
    }
    $idx = q("SELECT TABLE_NAME t, INDEX_NAME i, NON_UNIQUE nu, COLUMN_NAME c FROM information_schema.STATISTICS
              WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX")->fetchAll();
    foreach ($idx as $r) {
        if ((int)$r['nu'] === 0) $s[$r['t']]['uniques'][$r['i']][] = $r['c'];
    }
    foreach ($s as $t => &$info) {
        $u = $info['uniques'] ?? [];
        $info['pk'] = $u['PRIMARY'] ?? (count($u) ? reset($u) : null);
    }
    return $s;
}

function is_view(string $t): bool { return isset(vistas()[$t]); }

/** SQL de la vista como tabla derivada, con las reglas de la tabla base cuando corresponde. */
function view_sql(string $t, ?string $uid): string {
    $v = vistas()[$t];
    $sel = [];
    foreach ($v['cols'] as $k => $c) $sel[] = is_int($k) ? qi($c) : "$c AS " . qi($k);
    $where = $v['invoker'] ? policy_expr($v['base'], 'SELECT', 'using', $uid) : '1';
    return '(SELECT ' . implode(', ', $sel) . ' FROM ' . qi($v['base']) . " WHERE $where)";
}

function table_info(string $t): array {
    $s = schema();
    if (is_view($t)) {
        static $vc = [];
        if (!isset($vc[$t])) {
            $base = $s[vistas()[$t]['base']]['cols'];
            $cols = [];
            foreach (vistas()[$t]['cols'] as $k => $c) {
                if (is_int($k)) $cols[$c] = $base[$c];
                else $cols[$k] = $base[$k] ?? ['dt' => 'text', 'ct' => 'text', 'auto' => false];
            }
            $vc[$t] = ['cols' => $cols, 'uniques' => [], 'pk' => null, 'view' => true];
        }
        return $vc[$t];
    }
    if (!isset($s[$t]) || in_array($t, HIDDEN_TABLES, true)) throw new ApiError("La tabla $t no existe.", 404, '42P01');
    return $s[$t];
}

function col_check(string $t, string $c): array {
    $info = table_info($t);
    if (!isset($info['cols'][$c])) throw new ApiError("La columna $c no existe en $t.", 400, '42703');
    return $info['cols'][$c];
}

function qi(string $id): string { return '`' . str_replace('`', '``', $id) . '`'; }

/** Convierte un valor que llega del navegador al formato de la columna en MySQL. */
function to_db($v, array $col) {
    if ($v === null) return null;
    $dt = $col['dt'];
    if ($col['ct'] === 'tinyint(1)') {
        if (is_bool($v)) return $v ? 1 : 0;
        if (is_string($v)) return in_array(strtolower($v), ['true', 't', '1'], true) ? 1 : 0;
        return $v ? 1 : 0;
    }
    if ($dt === 'json' || $dt === 'longtext' && (is_array($v) || is_object($v))) {
        return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
    if ($dt === 'datetime' || $dt === 'timestamp') {
        if (is_string($v) && $v !== '') {
            try { $d = new DateTimeImmutable($v); } catch (Exception $e) { throw new ApiError("Fecha inválida: $v", 400, '22007'); }
            return $d->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s.u');
        }
    }
    if (is_array($v) || is_object($v)) return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (is_bool($v)) return $v ? 1 : 0;
    return $v;
}

/** Convierte una fila de MySQL al formato que devolvía Supabase (booleanos, JSON, fechas ISO en UTC). */
function from_db(array $row, string $t): array {
    $cols = is_view($t) ? table_info($t)['cols'] : (schema()[$t]['cols'] ?? []);
    foreach ($row as $k => $v) {
        if ($v === null || !isset($cols[$k])) continue;
        $c = $cols[$k];
        if ($c['ct'] === 'tinyint(1)') $row[$k] = (bool)(int)$v;
        elseif ($c['dt'] === 'json' || ($c['dt'] === 'longtext' && str_contains($c['ct'], 'longtext') && is_string($v) && json_is_col($t, $k))) $row[$k] = json_decode((string)$v, true);
        elseif ($c['dt'] === 'datetime' || $c['dt'] === 'timestamp') $row[$k] = iso_ts((string)$v);
        elseif (in_array($c['dt'], ['int', 'bigint', 'smallint', 'tinyint', 'mediumint'], true)) $row[$k] = (int)$v;
        elseif (in_array($c['dt'], ['float', 'double'], true)) $row[$k] = (float)$v;
        elseif ($c['dt'] === 'decimal') $row[$k] = (float)$v;
        elseif ($c['dt'] === 'time') $row[$k] = substr((string)$v, 0, 8);
    }
    return $row;
}

/** MariaDB guarda JSON como LONGTEXT con una regla json_valid; lo detectamos una vez. */
function json_is_col(string $t, string $c): bool {
    static $map = null;
    if ($map === null) {
        $map = [];
        foreach (q("SELECT TABLE_NAME t, CHECK_CLAUSE cc FROM information_schema.CHECK_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE()")->fetchAll() as $r) {
            if (preg_match('/json_valid\(`?([a-zA-Z0-9_]+)`?\)/', $r['cc'], $m)) $map[$r['t']][$m[1]] = true;
        }
    }
    return isset($map[$t][$c]);
}
