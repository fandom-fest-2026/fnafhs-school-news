<?php
// set_department_game_role(p_game_slug text, p_role_id text) -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $slug = fn_arg_text($a, 'p_game_slug');
    $roleIn = fn_arg_text($a, 'p_role_id');
    $role = mb_strtolower(trim($roleIn ?? '', ' '), 'UTF-8');
    if ($role === '') $role = null;
    if ($uid === null) fn_raise('Debes iniciar sesión.');
    $valid = match ($slug) {
        'consejo-estudiantil' => ['pres', 'tes', 'sec'],
        'equipo-computacion' => ['dev', 'qa', 'dis'],
        'equipo-arte' => ['pin', 'ilu', 'acu'],
        'club-ciencias' => ['qui', 'bio', 'fis'],
        'equipo-deportes' => ['cap', 'del', 'por'],
        'club-literatura' => ['poe', 'nov', 'cro'],
        'teatro-expresion' => ['dra', 'com', 'vil'],
        default => null,
    };
    if ($valid === null) fn_raise('Departamento o juego no válido.');
    if ($role !== null && !in_array($role, $valid, true)) fn_raise('El rol seleccionado no pertenece a este departamento.');
    $now = now_utc();
    fn_exec('INSERT INTO department_game_progress (user_id, game_slug, role_id, updated_at) VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE role_id = ?, updated_at = ?', [$uid, $slug, $role, $now, $role, $now]);
    return null;
};
