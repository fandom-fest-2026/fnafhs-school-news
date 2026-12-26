<?php
// Lee y valida los argumentos de los casos de uso, y da formato a lo que devuelven.
declare(strict_types=1);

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

/** trim()/btrim() de Postgres: solo quita espacios. */
function fn_btrim(?string $s): ?string { return $s === null ? null : trim($s, ' '); }

/** nullif(trim(coalesce(x,'')), '') */
function fn_nullif_trim(?string $s): ?string {
    $t = trim($s ?? '', ' ');
    return $t === '' ? null : $t;
}
