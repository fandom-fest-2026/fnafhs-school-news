<?php
// fnafhs_close_department_election(p_election_id uuid) -> uuid (ganador o null)  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $id = fn_arg_uuid($a, 'p_election_id');
    $e = q_one("SELECT department_id, ends_at FROM department_elections WHERE id = ? AND status = 'open' FOR UPDATE", [$id]);
    if (!$e) fn_raise('Eleccion no abierta.');
    $dept = $e['department_id'];
    if (!fn_can_manage_department($dept, $uid)) fn_raise('No tienes permiso para cerrar esta eleccion.');
    if ($e['ends_at'] !== null && now_utc() < (string)$e['ends_at']) fn_raise('La votacion aun no ha terminado.');
    $w = q_val('SELECT candidate_id FROM department_votes WHERE election_id = ? GROUP BY candidate_id ORDER BY COUNT(*) DESC, candidate_id ASC LIMIT 1', [$id]);
    $winner = $w === null ? null : (string)$w;
    $now = fn_now_iso();
    sys_update_where('department_elections', ['id' => $id], ['status' => 'closed', 'winner_id' => $winner, 'closed_at' => $now], $uid);
    if ($winner !== null) {
        foreach (q("SELECT id FROM department_members WHERE department_id = ? AND role = 'president' AND user_id <> ? AND status = 'active'", [$dept, $winner])->fetchAll() as $r) {
            sys_update_where('department_members', ['id' => $r['id']], ['role' => 'member', 'updated_at' => $now], $uid);
        }
        sys_update_where('department_members', ['department_id' => $dept, 'user_id' => $winner, 'status' => 'active'], ['role' => 'president', 'updated_at' => $now], $uid);
    }
    return $winner;
};
