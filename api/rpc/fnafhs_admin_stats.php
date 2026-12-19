<?php
// fnafhs_admin_stats(days_back int = 30) -> jsonb  [SECURITY INVOKER: se aplican las políticas de lectura del usuario]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $daysBack = fn_arg_int($a, 'days_back', false, 30);
    if (!fn_is_community_admin($uid)) fn_raise('No autorizado');
    $days = max(1, $daysBack === null ? 90 : min($daysBack, 90));
    $since = fn_utc_date(-$days);
    $pa = policy_expr('fnafhs_analytics', 'SELECT', 'using', $uid);
    $pp = policy_expr('profiles', 'SELECT', 'using', $uid);
    $pr = policy_expr('fnafhs_reports', 'SELECT', 'using', $uid);
    $sections = q("SELECT section, COUNT(*) AS total FROM fnafhs_analytics WHERE $pa AND event_type = 'section' AND event_date >= ?
                   GROUP BY section ORDER BY total DESC LIMIT 10", [$since])->fetchAll();
    return [
        'days' => $days,
        'visits' => (int)q_val("SELECT COUNT(*) FROM fnafhs_analytics WHERE $pa AND event_type = 'visit' AND event_date >= ?", [$since]),
        'sections' => array_map(fn($r) => ['section' => (string)$r['section'], 'total' => (int)$r['total']], $sections),
        'new_users' => (int)q_val("SELECT COUNT(*) FROM profiles WHERE $pp AND created_at >= ?", [fn_utc_ago($days * 86400)]),
        'pending_reports' => (int)q_val("SELECT COUNT(*) FROM fnafhs_reports WHERE $pr AND status = 'pending'"),
    ];
};
