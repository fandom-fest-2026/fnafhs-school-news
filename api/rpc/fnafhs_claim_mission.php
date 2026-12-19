<?php
// fnafhs_claim_mission(p_key text) -> jsonb (fnafhs_progress del usuario)  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $key = fn_arg_text($a, 'p_key');
    if ($uid === null) fn_raise('Inicia sesión para reclamar misiones');
    $m = q_one('SELECT * FROM fnafhs_missions WHERE `key` = ? AND active', [$key]);
    if (!$m) fn_raise('Esa misión no está disponible');
    if (fn_metric($uid, $m['metric']) < (int)$m['goal']) fn_raise('Aún no cumples esta misión');
    $ok = fn_insert_ignore('fnafhs_mission_claims', ['user_id' => $uid, 'mission_key' => $m['key'], 'xp' => (int)$m['xp'], 'claimed_at' => now_utc()]);
    if (!$ok) fn_raise('Ya reclamaste esta misión');
    return fn_progress($uid, $uid);
};
