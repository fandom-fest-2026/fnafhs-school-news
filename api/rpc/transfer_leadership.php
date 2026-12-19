<?php
// transfer_leadership(p_user_id uuid) -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $target = fn_arg_uuid($a, 'p_user_id');
    $b = $uid === null ? null : q_one('SELECT * FROM bands WHERE leader_id = ? FOR UPDATE', [$uid]);
    if (!$b) fn_raise('Solo el líder puede ceder el liderazgo.');
    if ($target !== null && $target === $uid) fn_raise('Ya eres el líder.');
    if ($target === null || !q_val('SELECT 1 FROM band_members WHERE user_id = ? AND band_id = ?', [$target, $b['id']])) fn_raise('Esa persona no está en tu grupo.');
    sys_update_where('bands', ['id' => $b['id']], ['leader_id' => $target], $uid);
    return null;
};
