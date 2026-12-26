<?php
// claim_department_game_play(p_game_slug text) -> jsonb  [SECURITY DEFINER]
// ON CONFLICT ... DO UPDATE SET plays = plays + 1 WHERE plays < 2 RETURNING plays
//  -> INSERT ... ON DUPLICATE KEY UPDATE plays = IF(plays < 2, plays + 1, plays) y se mira rowCount (0 = no se actualizó).
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $slug = fn_arg_text($a, 'p_game_slug');
    if ($uid === null) fn_raise('Debes iniciar sesión.');
    if ($slug === null || !in_array($slug, FN_GAME_SLUGS, true)) fn_raise('Departamento o juego no válido.');
    $day = fn_lima_date();
    $n = fn_exec('INSERT INTO department_game_daily_plays (user_id, game_slug, play_date, plays) VALUES (?, ?, ?, 1)
                  ON DUPLICATE KEY UPDATE plays = IF(plays < 2, plays + 1, plays)', [$uid, $slug, $day]);
    $plays = null;
    if ($n > 0) $plays = (int)q_val('SELECT plays FROM department_game_daily_plays WHERE user_id = ? AND game_slug = ? AND play_date = ?', [$uid, $slug, $day]);
    return ['allowed' => $plays !== null, 'remaining' => 2 - ($plays ?? 2)];
};
