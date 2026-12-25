<?php
// save_department_game_best_score(p_game_slug text, p_score int) -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $slug = fn_arg_text($a, 'p_game_slug');
    $score = fn_arg_int($a, 'p_score');
    if ($uid === null) fn_raise('Debes iniciar sesión.');
    if ($slug !== null && !in_array($slug, FN_GAME_SLUGS, true)) fn_raise('Juego no válido.');
    if ($score === null || $score < 0 || $score > RECORD_MAX) fn_raise('Récord no válido.');
    // En el INSERT updated_at queda con su valor por defecto (now()).
    fn_exec('INSERT INTO department_game_progress (user_id, game_slug, best_score) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE best_score = GREATEST(best_score, ?), updated_at = ?', [$uid, $slug, $score, $score, now_utc()]);
    return null;
};
