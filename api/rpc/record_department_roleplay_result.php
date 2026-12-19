<?php
// record_department_roleplay_result(p_game_slug text, p_mission_index int, p_option_index int) -> jsonb  [SECURITY DEFINER]
// La búsqueda dinámica de la firma de award_department_game_xp en pg_proc se reemplaza por la llamada directa.
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $slug = fn_arg_text($a, 'p_game_slug');
    $mi = fn_arg_int($a, 'p_mission_index');
    $oi = fn_arg_int($a, 'p_option_index');
    if ($uid === null) fn_raise('Debes iniciar sesión para registrar esta misión.', '28000');
    if ($slug !== null && !in_array($slug, FN_GAME_SLUGS, true)) fn_raise('Departamento no válido.', '22023');
    if (($mi !== null && ($mi < 0 || $mi > 2)) || ($oi !== null && ($oi < 0 || $oi > 2))) fn_raise('La misión o la opción no son válidas.', '22023');

    // Puntuaciones permitidas (ROLEPLAY_AREAS de department-games.js).
    $tables = [
        'consejo-estudiantil' => [10, 8, 2, 10, 8, 3, 10, 8, 1],
        'equipo-computacion' => [10, 8, 1, 10, 8, 0, 10, 9, 0],
        'equipo-arte' => [10, 8, 0, 10, 8, 2, 10, 8, 0],
        'club-ciencias' => [10, 8, 0, 10, 8, 0, 10, 8, 0],
        'equipo-deportes' => [10, 8, 0, 10, 8, 0, 10, 8, 1],
        'club-literatura' => [10, 8, 1, 10, 8, 2, 10, 8, 2],
        'teatro-expresion' => [10, 8, 1, 10, 8, 0, 10, 8, 2],
    ];
    $score = ($slug !== null && $mi !== null && $oi !== null) ? ($tables[$slug][$mi * 3 + $oi] ?? null) : null;
    if ($score === null) fn_raise('No se pudo calcular la puntuación.', '22023');

    $now = now_utc();
    fn_insert_ignore('department_roleplay_attempts', ['user_id' => $uid, 'game_slug' => $slug, 'mission_index' => $mi, 'attempts_used' => 0, 'updated_at' => $now]);
    // UPDATE condicional (nunca supera 2); FOR UPDATE implícito del UPDATE serializa peticiones simultáneas.
    $n = fn_exec('UPDATE department_roleplay_attempts SET attempts_used = attempts_used + 1, updated_at = ?
                  WHERE user_id = ? AND game_slug = ? AND mission_index = ? AND attempts_used < 2', [$now, $uid, $slug, $mi]);
    $attempts = q_val('SELECT attempts_used FROM department_roleplay_attempts WHERE user_id = ? AND game_slug = ? AND mission_index = ?', [$uid, $slug, $mi]);
    if ($n === 0) {
        return ['allowed' => false, 'attempts_used' => $attempts === null ? 2 : (int)$attempts, 'attempts_remaining' => 0, 'score' => 0];
    }
    $attempts = (int)$attempts;

    if ($score > 0) {
        $xp = (int)fn_call_rpc('award_department_game_xp', ['p_game_slug' => $slug, 'p_amount' => $score, 'p_event_key' => uuid4()], $uid);
    } else {
        $xp = (int)(q_val('SELECT xp FROM department_game_progress WHERE user_id = ? AND game_slug = ?', [$uid, $slug]) ?? 0);
    }

    // El ranking oficial también recibe el resultado del intento (máximo 10).
    fn_call_rpc('submit_game_score', ['p_game_slug' => $slug, 'p_score' => $score, 'p_won' => $score >= 8], $uid);

    return ['allowed' => true, 'attempts_used' => $attempts, 'attempts_remaining' => 2 - $attempts, 'score' => $score, 'xp' => $xp];
};
