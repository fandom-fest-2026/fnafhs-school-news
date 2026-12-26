<?php
// Lo que se revisa al escribir en el rol, editar una ficha o cambiar de equipo.
declare(strict_types=1);

/** handle_team_representative_departure (SECURITY DEFINER) */
function hk_team_representative_departure(array $new, array $old, ?string $uid): void {
    $winner = null;
    foreach ([$old['team'] ?? null, $old['team2'] ?? null] as $team) {
        if ($team === null || $team === '') continue;
        if ((($new['team'] ?? null) !== null && $new['team'] === $team) || (($new['team2'] ?? null) !== null && $new['team2'] === $team)) continue;

        $election = q_one("SELECT * FROM team_elections WHERE team = ? AND status IN ('open','closed') AND ends_at <= ?
                           ORDER BY created_at DESC LIMIT 1 FOR UPDATE", [$team, now_utc()]);
        if (!$election) continue;

        // Ganador con la composición anterior del equipo (la fila del perfil todavía no se actualizó).
        $w = q_val("SELECT v.candidate_id FROM team_votes v JOIN profiles p ON p.id = v.candidate_id
                    WHERE v.election_id = ? AND (p.id <> ? OR p.team = ? OR p.team2 = ?)
                    GROUP BY v.candidate_id ORDER BY COUNT(*) DESC, MIN(v.created_at) ASC, v.candidate_id LIMIT 1",
            [$election['id'], $old['id'], $team, $team]);
        $winner = $w === null ? null : (string)$w; // SELECT INTO sin filas deja NULL

        if ($winner !== null && $winner === $old['id']) {
            fn_exec("UPDATE team_elections SET status = 'superseded', winner_id = ?, closed_at = COALESCE(closed_at, ends_at) WHERE id = ?",
                [$old['id'], $election['id']]);
            // on conflict (team) where status in ('pending','open') do nothing  -> índice parcial emulado
            if (!q_val("SELECT 1 FROM team_elections WHERE team = ? AND status IN ('pending','open') LIMIT 1 FOR UPDATE", [$team])) {
                fn_exec("INSERT INTO team_elections (id, team, status, created_at) VALUES (?, ?, 'pending', ?)", [uuid4(), $team, now_utc()]);
            }
        } else {
            fn_exec("UPDATE team_elections SET status = 'closed', winner_id = ?, closed_at = COALESCE(closed_at, ends_at) WHERE id = ?",
                [$winner, $election['id']]);
        }
    }
}

/** rol_antispam */
function hk_rol_antispam(array $new): void {
    if (q_val('SELECT 1 FROM rol_posts WHERE user_id = ? AND created_at > ? LIMIT 1', [$new['user_id'] ?? null, fn_utc_ago(SEGUNDOS_ENTRE_MENSAJES)])) {
        fn_raise('Espera unos segundos antes de escribir otra vez.');
    }
}

/** rol_preparar (insert: tirada de dado y reply_to válido; update: marca edited_at) */
function hk_rol_preparar(array &$new, ?array $old): void {
    if ($old !== null) {
        if (fn_changed($old, $new, 'message')) $new['edited_at'] = now_utc();
        return;
    }
    $new['roll'] = (($new['kind'] ?? 'msg') === 'dado') ? random_int(1, CARAS_DEL_DADO) : null;
    $replyTo = $new['reply_to'] ?? null;
    if ($replyTo !== null && !q_val('SELECT 1 FROM rol_posts WHERE id = ? AND place = ?', [$replyTo, $new['place'] ?? null])) {
        $new['reply_to'] = null;
    }
}

/** rol_sheets_check_department (errcode 42501) */
function hk_rol_sheets_check_department(array $new, ?array $old, ?string $uid): void {
    if ($uid === null) return;
    if ($old !== null && !fn_changed($old, $new, 'grade')) return;
    $slug = departamento_exigido_por_grado((string)($new['grade'] ?? ''));
    if ($slug === null) return;
    if (fn_is_community_admin($uid)) return;
    if (q_val("SELECT 1 FROM department_members m JOIN departments d ON d.id = m.department_id
               WHERE d.slug = ? AND m.user_id = ? AND m.status = 'active' LIMIT 1", [$slug, $uid])) return;
    fn_raise('Solo los integrantes de ese departamento pueden elegirlo', '42501');
}
