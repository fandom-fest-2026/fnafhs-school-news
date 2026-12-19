<?php
// get_christmas_content() -> jsonb  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    if ($uid === null) fn_raise_perm('Debes iniciar sesión', $uid);
    $isAdmin = (bool)q_val("SELECT 1 FROM profiles WHERE id = ? AND role = 'admin'", [$uid]);
    $s = q_one('SELECT * FROM christmas_secret WHERE id = 1');
    if (!$s) fn_raise('Sin contenido', 'P0002');
    $isTest = $s['test_user_id'] !== null && $s['test_user_id'] === $uid;
    if (!$isAdmin && !$isTest && now_utc() < (string)$s['unlock_at']) fn_raise_perm('La sorpresa aún está cerrada', $uid);
    return json_decode((string)$s['content'], true);
};
