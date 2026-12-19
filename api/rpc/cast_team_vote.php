<?php
// cast_team_vote(p_team text, p_candidate_id uuid = null, p_action text = 'vote') -> jsonb  [SECURITY DEFINER]
// pg_advisory_xact_lock('team-election:'||team) -> fn_xact_lock (GET_LOCK) + SELECT ... FOR UPDATE.
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $team = fn_arg_text($a, 'p_team');
    $candidate = fn_arg_uuid($a, 'p_candidate_id', false, null);
    $action = fn_arg_text($a, 'p_action', false, 'vote');
    if ($uid === null) fn_raise('Debes iniciar sesión para votar.');
    if ($action === null || !in_array($action, ['vote', 'clear'], true)) {
        if ($action !== null) fn_raise('Acción de voto no válida.');
    }
    if (!q_val('SELECT 1 FROM profiles WHERE id = ? AND (team = ? OR team2 = ?)', [$uid, $team, $team])) {
        fn_raise('Solo los integrantes del equipo pueden votar.');
    }

    fn_xact_lock('team-election:' . $team);
    $now = now_utc();

    $e = q_one("SELECT * FROM team_elections WHERE team = ? AND status IN ('pending','open') ORDER BY created_at DESC LIMIT 1 FOR UPDATE", [$team]);
    if (!$e) {
        $id = uuid4();
        fn_exec("INSERT INTO team_elections (id, team, status, created_at) VALUES (?, ?, 'pending', ?)", [$id, $team, $now]);
        $e = q_one('SELECT * FROM team_elections WHERE id = ?', [$id]);
    }

    if ($e['status'] === 'pending') {
        $ends = gmdate('Y-m-d H:i:s', strtotime(substr($now, 0, 19) . ' UTC') + 86400) . substr($now, 19);
        fn_exec("UPDATE team_elections SET status = 'open', started_at = ?, ends_at = ? WHERE id = ?", [$now, $ends, $e['id']]);
        $e = q_one('SELECT * FROM team_elections WHERE id = ?', [$e['id']]);
    } elseif ($e['ends_at'] !== null && $now >= $e['ends_at']) {
        fn_raise('La votación de este equipo ya cerró.');
    }

    if ($action === 'clear') {
        fn_exec('DELETE FROM team_votes WHERE election_id = ? AND voter_id = ?', [$e['id'], $uid]);
    } else {
        if ($candidate === null) fn_raise('Selecciona a un integrante para votar.');
        if (!q_val('SELECT 1 FROM profiles WHERE id = ? AND (team = ? OR team2 = ?)', [$candidate, $team, $team])) {
            fn_raise('La persona elegida ya no pertenece a este equipo.');
        }
        fn_exec('INSERT INTO team_votes (election_id, voter_id, candidate_id, team, created_at) VALUES (?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE candidate_id = ?', [$e['id'], $uid, $candidate, $team, $now, $candidate]);
    }
    return ['election_id' => $e['id'], 'ends_at' => $e['ends_at'] === null ? null : iso_ts((string)$e['ends_at'])];
};
