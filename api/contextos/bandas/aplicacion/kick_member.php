<?php
// kick_member(p_user_id uuid) -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $target = fn_arg_uuid($a, 'p_user_id');
    $b = $uid === null ? null : q_one('SELECT * FROM bands WHERE leader_id = ?', [$uid]);
    if (!$b) fn_raise('Solo el líder puede expulsar integrantes.');
    if ($target !== null && $target === $uid) fn_raise('No puedes expulsarte a ti mismo. Usa "Salir del grupo".');
    $n = $target === null ? 0 : sys_delete_where('band_members', ['user_id' => $target, 'band_id' => $b['id']], $uid);
    if ($n === 0) fn_raise('Esa persona no está en tu grupo.');
    return null;
};
