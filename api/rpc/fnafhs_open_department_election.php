<?php
// fnafhs_open_department_election(p_election_id uuid, p_starts_at timestamptz, p_ends_at timestamptz) -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $id = fn_arg_uuid($a, 'p_election_id');
    $starts = fn_arg_ts($a, 'p_starts_at');
    $ends = fn_arg_ts($a, 'p_ends_at');
    if ($starts === null || $ends === null || $ends <= $starts) fn_raise('Fechas de eleccion invalidas.');
    $e = q_one("SELECT department_id FROM department_elections WHERE id = ? AND status = 'pending' FOR UPDATE", [$id]);
    if (!$e) fn_raise('Eleccion no disponible para abrir.');
    if (!fn_can_manage_department($e['department_id'], $uid)) fn_raise('No tienes permiso para abrir esta eleccion.');
    if (!q_val('SELECT 1 FROM department_candidates WHERE election_id = ? LIMIT 1', [$id])) fn_raise('Agrega al menos un candidato.');
    sys_update_where('department_elections', ['id' => $id], ['status' => 'open', 'started_at' => iso_ts($starts), 'ends_at' => iso_ts($ends)], $uid);
    return null;
};
