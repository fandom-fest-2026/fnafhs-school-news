<?php
// rol_ranking() -> TABLE(team text, points bigint)  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $rows = q("SELECT pr.team AS team, SUM(u.pts) AS points FROM (
                 SELECT user_id, SUM(pts) AS pts FROM (
                   SELECT user_id, LEAST(COUNT(*), 50) AS pts FROM rol_posts WHERE created_at > ? GROUP BY user_id
                   UNION ALL
                   SELECT user_id, COUNT(*) * 3 AS pts FROM rol_attendance WHERE day > ? GROUP BY user_id
                 ) x GROUP BY user_id
               ) u JOIN profiles pr ON pr.id = u.user_id
               WHERE pr.team IS NOT NULL GROUP BY pr.team ORDER BY points DESC LIMIT 10",
        [fn_utc_ago(7 * 86400), fn_utc_date(-7)])->fetchAll();
    return array_map(fn($r) => fn_out_row($r, ['team' => 'text', 'points' => 'int']), $rows);
};
