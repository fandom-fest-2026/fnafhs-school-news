<?php
// submit_game_score(p_game_slug text, p_score int, p_won boolean = false) -> jsonb  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $slug = fn_arg_text($a, 'p_game_slug');
    $score = fn_arg_int($a, 'p_score');
    $won = fn_arg_bool($a, 'p_won', false, false);
    if ($uid === null) fn_raise('Debes iniciar sesión para guardar puntuaciones.');
    if ($score === null || $score < 0 || $score > 1000000) fn_raise('Puntuación no válida.');
    $dept = q_one('SELECT * FROM departments WHERE slug = ? LIMIT 1', [$slug]);
    if (!$dept) fn_raise('Juego o departamento no válido.');
    if (!q_val("SELECT 1 FROM department_members WHERE department_id = ? AND user_id = ? AND status = 'active'", [$dept['id'], $uid])
        && !q_val("SELECT 1 FROM profiles WHERE id = ? AND role = 'admin'", [$uid])) {
        fn_raise('Debes ser integrante activo de este departamento para sumar puntos.');
    }
    if (q_val('SELECT 1 FROM game_scores WHERE user_id = ? AND game_slug = ? AND created_at > ? LIMIT 1', [$uid, $slug, fn_utc_ago(8)])) {
        fn_raise('Espera unos segundos antes de registrar otra partida.');
    }
    $faction = q_one("SELECT * FROM game_factions WHERE faction_type = 'department' AND faction_ref = ?", [$dept['id']]);
    if (!$faction) fn_raise('No se encontró el grupo para el ranking.');
    $p = q_one('SELECT character_name, username FROM profiles WHERE id = ?', [$uid]);
    $username = $p ? ($p['character_name'] ?? $p['username'] ?? 'Estudiante') : null;
    $now = now_utc();
    fn_exec('INSERT INTO game_scores (user_id, faction_id, game_slug, username, score, won, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [$uid, $faction['id'], $slug, $username ?? 'Estudiante', $score, ($won ?? false) ? 1 : 0, $now]);
    $points = 0;
    if ($won ?? false) {
        $points = 10 + min(20, intdiv($score, 100)); // floor(score/100) con score >= 0
        fn_exec('UPDATE game_factions SET points = points + ?, wins = wins + 1, updated_at = ? WHERE id = ?', [$points, $now, $faction['id']]);
    }
    return ['saved' => true, 'points_awarded' => $points, 'faction' => $faction['faction_name']];
};
