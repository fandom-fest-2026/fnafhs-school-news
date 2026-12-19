<?php
// set_instrument(p_instrument text) -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $instrument = fn_arg_text($a, 'p_instrument');
    if ($uid === null) fn_raise('Inicia sesión.');
    if (mb_strlen(fn_btrim($instrument ?? '')) === 0) fn_raise('Elige un rol.');
    $n = sys_update_where('band_members', ['user_id' => $uid], ['instrument' => fn_btrim($instrument)], $uid);
    if ($n === 0) fn_raise('No perteneces a ningún grupo.');
    return null;
};
