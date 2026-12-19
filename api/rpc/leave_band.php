<?php
// leave_band() -> text ('disbanded' | 'transferred' | 'left')  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    if ($uid === null) fn_raise('Inicia sesión.');
    $m = q_one('SELECT * FROM band_members WHERE user_id = ?', [$uid]);
    if (!$m) fn_raise('No perteneces a ningún grupo.');
    $b = q_one('SELECT * FROM bands WHERE id = ? FOR UPDATE', [$m['band_id']]);
    if ($b && $b['leader_id'] === $uid) {
        $next = q_val('SELECT user_id FROM band_members WHERE band_id = ? AND user_id <> ? ORDER BY joined_at ASC LIMIT 1', [$b['id'], $uid]);
        if ($next === null) {
            sys_delete_where('bands', ['id' => $b['id']], $uid); // borra también integrantes y solicitudes (ON DELETE CASCADE)
            touch_table('band_members');
            touch_table('band_join_requests');
            return 'disbanded';
        }
        sys_update_where('bands', ['id' => $b['id']], ['leader_id' => $next], $uid);
        sys_delete_where('band_members', ['user_id' => $uid], $uid);
        return 'transferred';
    }
    sys_delete_where('band_members', ['user_id' => $uid], $uid);
    return 'left';
};
