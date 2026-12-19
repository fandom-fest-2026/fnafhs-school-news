<?php
// Equivalentes en PHP de los triggers de Supabase. query.php llama hook() antes y después de cada insert/update/delete.
// $new y $old son filas en formato MySQL (como las entrega PDO). Los BEFORE pueden cambiar $new o lanzar ApiError.
// Orden: Postgres dispara los triggers del mismo momento por orden alfabético de nombre; aquí se respeta ese orden.
// "UPDATE OF col" solo se dispara si la columna cambió de valor (no podemos saber qué columnas venían en el SET).
declare(strict_types=1);

/** true si alguna de las columnas cambió entre $old y $new (IS DISTINCT FROM). */
function fn_changed(?array $old, ?array $new, string ...$cols): bool {
    foreach ($cols as $c) {
        $a = $old[$c] ?? null;
        $b = $new[$c] ?? null;
        if (($a === null) !== ($b === null)) return true;
        if ($a !== null && (string)$a !== (string)$b) return true;
    }
    return false;
}

function hook(string $t, string $event, ?array &$new, ?array $old, ?string $uid): void {
    switch ("$t:$event") {
        // ---------------------------------------------------------------- bands
        case 'bands:before_update':
            hk_bands_guard($new);
            break;

        // ---------------------------------------------------------------- profiles
        case 'profiles:before_update':
            // trg_protect_profile_role: BEFORE UPDATE OF role
            if (fn_changed($old, $new, 'role')) hk_protect_profile_role($new, $old, $uid);
            // trg_team_representative_departure: BEFORE UPDATE OF team, team2 WHEN (team o team2 cambió)
            if (fn_changed($old, $new, 'team', 'team2')) hk_team_representative_departure($new, $old, $uid);
            break;
        case 'profiles:after_insert':
            hk_copiar_nombre_a_auth($new); // copiar_nombre: AFTER INSERT
            break;
        case 'profiles:after_update':
            if (fn_changed($old, $new, 'username', 'character_name')) hk_copiar_nombre_a_auth($new); // UPDATE OF username, character_name
            break;

        // ---------------------------------------------------------------- departments
        case 'departments:after_insert':
            hk_sync_game_department_faction($new);
            break;
        case 'departments:after_update':
            if (fn_changed($old, $new, 'name')) hk_sync_game_department_faction($new); // UPDATE OF name
            break;

        // ---------------------------------------------------------------- rol_posts
        case 'rol_posts:before_insert':
            hk_rol_antispam($new);       // rol_antispam
            hk_rol_preparar($new, null); // rol_preparar
            break;
        case 'rol_posts:before_update':
            hk_rol_preparar($new, $old);
            break;

        // ---------------------------------------------------------------- rol_sheets
        case 'rol_sheets:before_insert':
            hk_rol_sheets_check_department($new, null, $uid);
            break;
        case 'rol_sheets:before_update':
            hk_rol_sheets_check_department($new, $old, $uid);
            break;

        // ---------------------------------------------------------------- fnafhs_checkins
        case 'fnafhs_checkins:after_insert':
            hk_badge_seven_day_checkin($new); // fnafhs_badge_checkin_streak
            hk_award_checkin_streak($new);    // fnafhs_trg_checkin_streak
            break;

        // ---------------------------------------------------------------- comentarios
        case 'comment_replies:after_insert':
            hk_notify_comment_reply($new, $uid);
            break;
        case 'comment_reactions:after_insert':
            hk_notify_comment_like($new, $uid);
            break;
        case 'comment_reactions:after_update':
            if (fn_changed($old, $new, 'reaction')) hk_notify_comment_like($new, $uid); // UPDATE OF reaction
            break;

        // ---------------------------------------------------------------- bandas: solicitudes
        case 'band_join_requests:after_update':
            hk_notify_band_accept($new, $old, $uid);
            break;

        // ---------------------------------------------------------------- departamentos: integrantes
        case 'department_members:after_insert':
            hk_notify_department_accept($new, null, $uid);
            break;
        case 'department_members:after_update':
            if (fn_changed($old, $new, 'status')) hk_notify_department_accept($new, $old, $uid); // UPDATE OF status
            break;

        // ---------------------------------------------------------------- articles
        case 'articles:after_insert':
            // fnafhs_badge_article_published_insert WHEN (new.status = 'published')
            if (($new['status'] ?? null) === 'published') hk_badge_first_published_article($new);
            hk_award_first_article($new, null); // fnafhs_trg_first_article
            break;
        case 'articles:after_update':
            if (fn_changed($old, $new, 'status')) { // UPDATE OF status
                if (($new['status'] ?? null) === 'published') hk_badge_first_published_article($new); // fnafhs_badge_article_published_update
                hk_award_first_article($new, $old); // fnafhs_trg_first_article
            }
            break;

        // ---------------------------------------------------------------- fanart
        case 'fnafhs_fanart_entries:after_insert':
            if (($new['status'] ?? null) === 'approved') hk_badge_approved_fanart($new);
            break;
        case 'fnafhs_fanart_entries:after_update':
            if (fn_changed($old, $new, 'status') && ($new['status'] ?? null) === 'approved') hk_badge_approved_fanart($new);
            break;

        // ---------------------------------------------------------------- encuestas
        case 'fnafhs_poll_votes:after_insert':
            hk_badge_five_poll_votes($new);
            break;
    }
}

/* ======================================================================== funciones de trigger */

/** bands_guard */
function hk_bands_guard(array $new): void {
    $count = (int)q_val('SELECT COUNT(*) FROM band_members WHERE band_id = ?', [$new['id']]);
    if ($new['max_members'] !== null && (int)$new['max_members'] < $count) {
        fn_raise('El máximo de integrantes no puede ser menor que los que ya tiene el grupo.');
    }
}

/** fnafhs_protect_profile_role (errcode 42501) */
function hk_protect_profile_role(array $new, array $old, ?string $uid): void {
    if (fn_changed($old, $new, 'role') && $uid !== null) {
        fn_raise('No puedes cambiar tu rol', '42501');
    }
}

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

/** copiar_nombre_a_auth: guarda display_name en usuarios.datos (antes auth.users.raw_user_meta_data). */
function hk_copiar_nombre_a_auth(array $new): void {
    $u = q_one('SELECT datos FROM usuarios WHERE id = ? FOR UPDATE', [$new['id']]);
    if (!$u) return;
    $datos = ($u['datos'] !== null && $u['datos'] !== '') ? json_decode((string)$u['datos'], true) : null;
    if (!is_array($datos)) $datos = [];
    $username = $new['username'] ?? null;
    $datos['display_name'] = ($username !== null && $username !== '') ? $username : ($new['character_name'] ?? null);
    q('UPDATE usuarios SET datos = ? WHERE id = ?', [json_encode((object)$datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $new['id']]);
}

/** sync_game_department_faction */
function hk_sync_game_department_faction(array $new): void {
    fn_exec("INSERT INTO game_factions (id, faction_type, faction_ref, faction_name) VALUES (?, 'department', ?, ?)
             ON DUPLICATE KEY UPDATE faction_name = ?", [uuid4(), $new['id'], $new['name'], $new['name']]);
}

/** rol_antispam */
function hk_rol_antispam(array $new): void {
    if (q_val('SELECT 1 FROM rol_posts WHERE user_id = ? AND created_at > ? LIMIT 1', [$new['user_id'] ?? null, fn_utc_ago(5)])) {
        fn_raise('Espera unos segundos antes de escribir otra vez.');
    }
}

/** rol_preparar (insert: tirada de dado y reply_to válido; update: marca edited_at) */
function hk_rol_preparar(array &$new, ?array $old): void {
    if ($old !== null) {
        if (fn_changed($old, $new, 'message')) $new['edited_at'] = now_utc();
        return;
    }
    $new['roll'] = (($new['kind'] ?? 'msg') === 'dado') ? random_int(1, 20) : null;
    $replyTo = $new['reply_to'] ?? null;
    if ($replyTo !== null && !q_val('SELECT 1 FROM rol_posts WHERE id = ? AND place = ?', [$replyTo, $new['place'] ?? null])) {
        $new['reply_to'] = null;
    }
}

/** rol_sheets_check_department (errcode 42501) */
function hk_rol_sheets_check_department(array $new, ?array $old, ?string $uid): void {
    if ($uid === null) return;
    if ($old !== null && !fn_changed($old, $new, 'grade')) return;
    $g = mb_strtolower(trim((string)($new['grade'] ?? ''), ' '), 'UTF-8');
    $slug = match ($g) {
        'consejo estudiantil' => 'consejo-estudiantil',
        'equipo de computación', 'equipo de computacion' => 'equipo-computacion',
        default => null,
    };
    if ($slug === null) return;
    if (q_val("SELECT 1 FROM profiles WHERE id = ? AND role = 'admin'", [$uid])) return;
    if (q_val("SELECT 1 FROM department_members m JOIN departments d ON d.id = m.department_id
               WHERE d.slug = ? AND m.user_id = ? AND m.status = 'active' LIMIT 1", [$slug, $uid])) return;
    fn_raise('Solo los integrantes de ese departamento pueden elegirlo', '42501');
}

/** fnafhs_award_checkin_streak (racha de 7 días hasta hoy, UTC) */
function hk_award_checkin_streak(array $new): void {
    $n = (int)q_val('SELECT COUNT(DISTINCT checkin_date) FROM fnafhs_checkins WHERE user_id = ? AND checkin_date BETWEEN ? AND ?',
        [$new['user_id'], fn_utc_date(-6), fn_utc_date()]);
    if ($n === 7) fn_insert_ignore('fnafhs_user_badges', ['user_id' => $new['user_id'], 'badge_key' => 'seven_day_checkin']);
}

/** fnafhs_badge_seven_day_checkin (racha de 7 días hasta la fecha del check-in) */
function hk_badge_seven_day_checkin(array $new): void {
    $d = new DateTimeImmutable((string)$new['checkin_date'], new DateTimeZone('UTC'));
    $n = (int)q_val('SELECT COUNT(DISTINCT checkin_date) FROM fnafhs_checkins WHERE user_id = ? AND checkin_date BETWEEN ? AND ?',
        [$new['user_id'], $d->modify('-6 days')->format('Y-m-d'), $d->format('Y-m-d')]);
    if ($n === 7) fn_grant_automatic_badge($new['user_id'], 'seven_day_checkin');
}

/** fnafhs_notify_comment_reply */
function hk_notify_comment_reply(array $new, ?string $uid): void {
    $owner = q_val('SELECT author_id FROM comments WHERE id = ?', [$new['comment_id']]);
    if ($owner !== null && $owner !== $new['author_id']) {
        sys_insert('fnafhs_notifications', [
            'recipient_id' => $owner, 'actor_id' => $new['author_id'], 'kind' => 'reply',
            'message' => 'Alguien respondió a tu comentario.', 'target_type' => 'article', 'target_id' => $new['article_id'],
        ], $uid);
    }
}

/** fnafhs_notify_comment_like ("on conflict do nothing": la tabla no tiene llave única aparte del id, siempre inserta) */
function hk_notify_comment_like(array $new, ?string $uid): void {
    if (($new['reaction'] ?? null) !== 'like') return;
    $owner = q_val('SELECT author_id FROM comments WHERE id = ?', [$new['comment_id']]);
    if ($owner !== null && $owner !== $new['user_id']) {
        sys_insert('fnafhs_notifications', [
            'recipient_id' => $owner, 'actor_id' => $new['user_id'], 'kind' => 'like',
            'message' => 'A alguien le gustó tu comentario.', 'target_type' => 'article', 'target_id' => $new['article_id'],
        ], $uid);
    }
}

/** fnafhs_notify_band_accept */
function hk_notify_band_accept(array $new, array $old, ?string $uid): void {
    if (fn_changed($old, $new, 'status') && $new['status'] === 'accepted') {
        $name = q_val('SELECT name FROM bands WHERE id = ?', [$new['band_id']]);
        sys_insert('fnafhs_notifications', [
            'recipient_id' => $new['user_id'], 'kind' => 'band',
            'message' => 'Tu solicitud para unirte a ' . ($name ?? 'una banda') . ' fue aceptada.',
            'target_type' => 'band', 'target_id' => $new['band_id'],
        ], $uid);
    }
}

/** fnafhs_notify_department_accept */
function hk_notify_department_accept(array $new, ?array $old, ?string $uid): void {
    if ($new['status'] === 'active' && ($old === null || fn_changed($old, $new, 'status'))) {
        $name = q_val('SELECT name FROM departments WHERE id = ?', [$new['department_id']]);
        sys_insert('fnafhs_notifications', [
            'recipient_id' => $new['user_id'], 'kind' => 'department',
            'message' => 'Tu ingreso a ' . ($name ?? 'un departamento') . ' fue aprobado.',
            'target_type' => 'department', 'target_id' => $new['department_id'],
        ], $uid);
    }
}

/** fnafhs_award_first_article */
function hk_award_first_article(array $new, ?array $old): void {
    if (($new['status'] ?? null) === 'published' && ($old === null || fn_changed($old, $new, 'status')) && ($new['author_id'] ?? null) !== null) {
        $other = q_val("SELECT 1 FROM articles a WHERE a.author_id = ? AND a.status = 'published' AND a.id <> ? LIMIT 1", [$new['author_id'], $new['id']]);
        if (!$other) fn_insert_ignore('fnafhs_user_badges', ['user_id' => $new['author_id'], 'badge_key' => 'first_article']);
    }
}

/** fnafhs_badge_first_published_article */
function hk_badge_first_published_article(array $new): void {
    if (($new['status'] ?? null) === 'published') fn_grant_automatic_badge($new['author_id'] ?? null, 'first_article');
}

/** fnafhs_badge_approved_fanart */
function hk_badge_approved_fanart(array $new): void {
    if (($new['status'] ?? null) === 'approved') fn_grant_automatic_badge($new['author_id'] ?? null, 'fanart_creator');
}

/** fnafhs_badge_five_poll_votes */
function hk_badge_five_poll_votes(array $new): void {
    $n = (int)q_val('SELECT COUNT(*) FROM fnafhs_poll_votes WHERE user_id = ?', [$new['user_id']]);
    if ($n >= 5) fn_grant_automatic_badge($new['user_id'], 'community_voice');
}

/* ======================================================================== alta de usuario */

/**
 * handle_new_user (trigger on_auth_user_created de auth.users): crea el perfil. Llamar desde auth.php justo después
 * de insertar en `usuarios` (dentro de la misma transacción). $meta = lo que era raw_user_meta_data.
 */
function handle_new_user(string $userId, string $email, array $meta): void {
    $u = $meta['username'] ?? null;
    if (is_bool($u)) $u = $u ? 'true' : 'false';
    elseif (is_array($u)) $u = json_encode($u, JSON_UNESCAPED_UNICODE);
    elseif ($u !== null) $u = (string)$u;
    $username = ($u !== null && $u !== '') ? $u : 'estudiante_' . substr($userId, 0, 8);
    // En Supabase el trigger corría en el alta (sin sesión), así que auth.uid() era NULL.
    sys_insert('profiles', ['id' => $userId, 'username' => $username], null);
}
