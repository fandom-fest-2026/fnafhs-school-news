<?php
// Métricas y progreso de cada estudiante, y entrega de insignias automáticas.
declare(strict_types=1);

/** fnafhs_grant_automatic_badge(user, key). */
function fn_grant_automatic_badge(?string $userId, ?string $badgeKey): void {
    if ($userId === null || $badgeKey === null) return;
    if (!in_array($badgeKey, INSIGNIAS_AUTOMATICAS, true)) return;
    fn_insert_ignore('fnafhs_user_badges', ['user_id' => $userId, 'badge_key' => $badgeKey, 'awarded_by' => null]);
}

/** fnafhs_metric(user, metric). */
function fn_metric(?string $user, ?string $metric): int {
    $sql = match ($metric) {
        'articles' => "SELECT COUNT(*) FROM articles WHERE author_id = ? AND status = 'published'",
        'fanarts' => "SELECT COUNT(*) FROM fnafhs_fanart_entries WHERE author_id = ? AND status = 'approved'",
        'checkins' => 'SELECT COUNT(*) FROM fnafhs_checkins WHERE user_id = ?',
        'poll_votes' => 'SELECT COUNT(*) FROM fnafhs_poll_votes WHERE user_id = ?',
        'comments' => 'SELECT COUNT(*) FROM comments WHERE author_id = ?',
        'badges' => 'SELECT COUNT(*) FROM fnafhs_user_badges WHERE user_id = ?',
        'dept_xp' => 'SELECT COALESCE(SUM(xp), 0) FROM department_game_progress WHERE user_id = ?',
        default => null,
    };
    if ($sql === null) return 0;
    $n = (int)q_val($sql, [$user]);
    if ($n > 2147483647) throw new ApiError('integer out of range', 400, '22003');
    return $n;
}

/** fnafhs_progress(p_user): null si no hay usuario; métricas y misiones reclamadas solo para uno mismo. */
function fn_progress(?string $user, ?string $uid): ?array {
    $v = $user ?? $uid;
    if ($v === null) return null;
    $r = [
        'dept_xp' => fn_metric($v, 'dept_xp'),
        'mission_xp' => (int)q_val('SELECT COALESCE(SUM(xp), 0) FROM fnafhs_mission_claims WHERE user_id = ?', [$v]),
    ];
    if ($uid !== null && $v === $uid) {
        $r['metrics'] = [];
        foreach (['articles', 'fanarts', 'checkins', 'poll_votes', 'comments', 'badges', 'dept_xp'] as $m) $r['metrics'][$m] = fn_metric($v, $m);
        $r['claimed'] = array_map('strval', q('SELECT mission_key FROM fnafhs_mission_claims WHERE user_id = ?', [$v])->fetchAll(PDO::FETCH_COLUMN));
    }
    return $r;
}
