<?php
// fnsn_award_event_badge(p_user uuid, p_badge text) -> text ('entregada' | 'repetida')  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $user = fn_arg_uuid($a, 'p_user');
    $badge = fn_arg_text($a, 'p_badge');
    if ($uid === null || !q_val("SELECT 1 FROM profiles WHERE id = ? AND role = 'admin'", [$uid])) {
        fn_raise('Solo administración puede entregar insignias');
    }
    $ok = fn_insert_ignore('fnsn_user_event_badges', ['user_id' => $user, 'badge_key' => $badge, 'awarded_by' => $uid, 'awarded_at' => now_utc()]);
    return $ok ? 'entregada' : 'repetida';
};
