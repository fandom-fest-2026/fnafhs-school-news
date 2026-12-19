<?php
// join_band(p_band_id uuid, p_instrument text) -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $bandId = fn_arg_uuid($a, 'p_band_id');
    $instrument = fn_arg_text($a, 'p_instrument');
    if ($uid === null) fn_raise('Inicia sesión para unirte a un grupo.');
    if (q_val('SELECT 1 FROM band_members WHERE user_id = ?', [$uid])) fn_raise('Ya perteneces a un grupo. Sal de él para unirte a otro.');
    if (mb_strlen(fn_btrim($instrument ?? '')) === 0) fn_raise('Elige tu rol en el grupo.');
    $b = q_one('SELECT * FROM bands WHERE id = ? FOR UPDATE', [$bandId]);
    if (!$b) fn_raise('Ese grupo ya no existe.');
    if (!(int)$b['is_open']) fn_raise('Este grupo no está reclutando integrantes.');
    if ((int)q_val('SELECT COUNT(*) FROM band_members WHERE band_id = ?', [$b['id']]) >= (int)$b['max_members']) fn_raise('Este grupo ya está completo.');
    sys_insert('band_members', ['user_id' => $uid, 'band_id' => $b['id'], 'instrument' => fn_btrim($instrument)], $uid);
    return null;
};
