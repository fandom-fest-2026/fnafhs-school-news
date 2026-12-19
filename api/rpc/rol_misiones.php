<?php
// rol_misiones() -> TABLE(id bigint, title text, body text, ends_at timestamptz, reveal text, active boolean)  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $now = now_utc();
    $isAdmin = $uid !== null && (bool)q_val("SELECT 1 FROM profiles WHERE id = ? AND role = 'admin'", [$uid]);
    $rows = q('SELECT id, title, body, ends_at, reveal FROM rol_missions WHERE starts_at <= ? AND ends_at > ? ORDER BY ends_at DESC LIMIT 5',
        [$now, fn_utc_ago(7 * 86400)])->fetchAll();
    $out = [];
    foreach ($rows as $r) {
        $r['reveal'] = ((string)$r['ends_at'] < $now || $isAdmin) ? $r['reveal'] : null;
        $r['active'] = (string)$r['ends_at'] > $now;
        $out[] = fn_out_row($r, ['id' => 'int', 'title' => 'text', 'body' => 'text', 'ends_at' => 'ts', 'reveal' => 'text', 'active' => 'bool']);
    }
    return $out;
};
