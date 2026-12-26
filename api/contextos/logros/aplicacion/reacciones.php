<?php
// Insignias que se entregan solas cuando pasa algo en otros contextos.
declare(strict_types=1);

/** fnafhs_award_checkin_streak (racha de 7 días hasta hoy, UTC) */
function hk_award_checkin_streak(array $new): void {
    $n = (int)q_val('SELECT COUNT(DISTINCT checkin_date) FROM fnafhs_checkins WHERE user_id = ? AND checkin_date BETWEEN ? AND ?',
        [$new['user_id'], fn_utc_date(-6), fn_utc_date()]);
    if ($n === DIAS_RACHA) fn_insert_ignore('fnafhs_user_badges', ['user_id' => $new['user_id'], 'badge_key' => 'seven_day_checkin']);
}

/** fnafhs_badge_seven_day_checkin (racha de 7 días hasta la fecha del check-in) */
function hk_badge_seven_day_checkin(array $new): void {
    $d = new DateTimeImmutable((string)$new['checkin_date'], new DateTimeZone('UTC'));
    $n = (int)q_val('SELECT COUNT(DISTINCT checkin_date) FROM fnafhs_checkins WHERE user_id = ? AND checkin_date BETWEEN ? AND ?',
        [$new['user_id'], $d->modify('-6 days')->format('Y-m-d'), $d->format('Y-m-d')]);
    if ($n === DIAS_RACHA) fn_grant_automatic_badge($new['user_id'], 'seven_day_checkin');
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
    if ($n >= VOTOS_PARA_VOZ_DE_LA_COMUNIDAD) fn_grant_automatic_badge($new['user_id'], 'community_voice');
}
