<?php
// fnsn_get_artist_vote_totals(p_month text) -> TABLE(nomination_id uuid, votes bigint)  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $month = fn_arg_text($a, 'p_month');
    $rows = q('SELECT nomination_id, COUNT(*) AS votes FROM fnsn_artist_votes WHERE month_key = ? GROUP BY nomination_id', [$month])->fetchAll();
    return array_map(fn($r) => fn_out_row($r, ['nomination_id' => 'text', 'votes' => 'int']), $rows);
};
