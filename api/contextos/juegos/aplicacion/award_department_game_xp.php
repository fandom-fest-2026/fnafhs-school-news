<?php
// award_department_game_xp(p_game_slug text, p_amount int, p_event_key uuid) -> integer  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $slug = fn_arg_text($a, 'p_game_slug');
    $amount = fn_arg_int($a, 'p_amount');
    $eventKey = fn_arg_uuid($a, 'p_event_key');
    if ($uid === null) fn_raise('Debes iniciar sesión.');
    if ($slug === null || !in_array($slug, FN_GAME_SLUGS, true)) {
        if ($slug !== null) fn_raise('Juego no válido.');
        // "null not in (...)" es NULL en Postgres: no lanza aquí y sigue (luego falla por NOT NULL si hay evento).
    }
    if ($amount === null || $amount < 1 || $amount > XP_MAX_POR_PREMIO || $eventKey === null) fn_raise('Recompensa no válida.');
    $now = now_utc();

    $inserted = fn_insert_ignore('department_game_xp_events', [
        'user_id' => $uid, 'event_key' => $eventKey, 'game_slug' => $slug, 'amount' => $amount, 'created_at' => $now,
    ]);
    if ($inserted) {
        $total = (int)q_val('SELECT COALESCE(SUM(amount), 0) FROM department_game_xp_events WHERE user_id = ? AND created_at >= ?',
            [$uid, gmdate('Y-m-d') . ' 00:00:00']);
        if ($total > XP_LIMITE_DIARIO) {
            fn_exec('DELETE FROM department_game_xp_events WHERE user_id = ? AND event_key = ?', [$uid, $eventKey]);
            fn_raise('Has alcanzado el límite diario de XP. Inténtalo mañana.');
        }
        fn_exec('INSERT INTO department_game_progress (user_id, game_slug, xp, updated_at) VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE xp = LEAST(100000, xp + ?), updated_at = ?', [$uid, $slug, $amount, $now, $amount, $now]);
    }
    $xp = q_val('SELECT xp FROM department_game_progress WHERE user_id = ? AND game_slug = ?', [$uid, $slug]);
    return (int)($xp ?? 0);
};
