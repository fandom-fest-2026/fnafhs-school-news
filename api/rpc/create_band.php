<?php
// create_band(...) -> uuid  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $name = fn_arg_text($a, 'p_name');
    $description = fn_arg_text($a, 'p_description');
    $genre = fn_arg_text($a, 'p_genre');
    $avatar = fn_arg_text($a, 'p_avatar_url');
    $social = fn_arg_text($a, 'p_social_url');
    if (!array_key_exists('p_seeking', $a)) fn_missing_arg('p_seeking');
    $seeking = $a['p_seeking'];
    if ($seeking !== null && !is_array($seeking)) throw new ApiError('malformed array literal: "' . (is_scalar($seeking) ? (string)$seeking : '') . '"', 400, '22P02');
    $isOpen = fn_arg_bool($a, 'p_is_open');
    $max = fn_arg_int($a, 'p_max');
    $instrument = fn_arg_text($a, 'p_instrument');

    if ($uid === null) fn_raise('Inicia sesión para crear un grupo.');
    if (q_val('SELECT 1 FROM band_members WHERE user_id = ?', [$uid])) fn_raise('Ya perteneces a un grupo. Sal de él para poder crear otro.');
    if (mb_strlen(fn_btrim($name ?? '')) < 3) fn_raise('El nombre del grupo debe tener al menos 3 caracteres.');
    if (mb_strlen(fn_btrim($instrument ?? '')) === 0) fn_raise('Elige tu rol en el grupo.');
    $nz = fn_nullif_trim(...);

    $key = sys_insert('bands', [
        'leader_id' => $uid,
        'name' => fn_btrim($name),
        'description' => $nz($description),
        'genre' => $nz($genre),
        'avatar_url' => $nz($avatar),
        'social_url' => $nz($social),
        'seeking' => array_values(array_map(fn($x) => $x === null ? null : (is_scalar($x) ? (is_bool($x) ? ($x ? 'true' : 'false') : (string)$x) : json_encode($x)), $seeking ?? [])),
        'is_open' => $isOpen ?? true,
        'max_members' => $max ?? 8,
    ], $uid);
    sys_insert('band_members', ['user_id' => $uid, 'band_id' => $key['id'], 'instrument' => fn_btrim($instrument)], $uid);
    return $key['id'];
};
