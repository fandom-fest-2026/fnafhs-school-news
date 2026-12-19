<?php
// fnafhs_weekly_mission_track(p_action text) -> void  [SECURITY DEFINER]
// Semana = date_trunc('week', hora de Lima) (lunes).
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $action = fn_arg_text($a, 'p_action');
    if ($uid === null) fn_raise('Debes iniciar sesión.');
    if ($action !== null && !in_array($action, ['rol_message', 'comment', 'article', 'fanart', 'poll_vote'], true)) fn_raise('Actividad no válida.');
    $week = fn_lima_week_start();
    $now = now_utc();
    foreach (q('SELECT id, target FROM fnafhs_weekly_missions WHERE action = ? AND active = 1', [$action])->fetchAll() as $m) {
        fn_exec('INSERT INTO fnafhs_weekly_progress (user_id, mission_id, week_start, progress, updated_at) VALUES (?, ?, ?, 1, ?)
                 ON DUPLICATE KEY UPDATE progress = LEAST(progress + 1, ?), updated_at = ?',
            [$uid, $m['id'], $week, $now, (int)$m['target'], $now]);
    }
    fn_exec('UPDATE fnafhs_weekly_progress p JOIN fnafhs_weekly_missions m ON p.mission_id = m.id
             SET p.completed_at = ?
             WHERE p.user_id = ? AND p.week_start = ? AND m.action = ? AND p.progress >= m.target AND p.completed_at IS NULL',
        [$now, $uid, $week, $action]);
    return null;
};
