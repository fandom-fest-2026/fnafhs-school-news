<?php
// Fechas en UTC y en hora de Lima.
declare(strict_types=1);

function now_utc(): string { return gmdate('Y-m-d H:i:s') . '.' . sprintf('%06d', (int)(fmod(microtime(true), 1) * 1e6)); }

function iso_ts(string $v): string {
    // "2026-12-02 05:00:06.855104" -> "2026-12-02T05:00:06.855104+00:00" (sin ceros de más, como PostgREST)
    if (!preg_match('/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)(?:\.(\d+))?/', $v, $m)) return $v;
    $frac = isset($m[3]) ? rtrim($m[3], '0') : '';
    return $m[1] . 'T' . $m[2] . ($frac !== '' ? '.' . $frac : '') . '+00:00';
}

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
