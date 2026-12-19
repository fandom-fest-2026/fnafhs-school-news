<?php
// fnafhs_review_department_member(p_member_id uuid, p_approve boolean) -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $id = fn_arg_uuid($a, 'p_member_id');
    $approve = fn_arg_bool($a, 'p_approve');
    $m = q_one('SELECT * FROM department_members WHERE id = ?', [$id]);
    if (!$m) fn_raise('Solicitud no encontrada.');
    $mode = q_val('SELECT join_mode FROM departments WHERE id = ?', [$m['department_id']]);
    if ($mode === 'admin_only') fn_raise('Este departamento solo admite designaciones administrativas.');
    if (!(fn_is_admin($uid) || fn_can_manage_department($m['department_id'], $uid))) fn_raise('No tienes permiso para revisar solicitudes.');
    $now = fn_now_iso();
    $row = q_one("SELECT * FROM department_members WHERE id = ? AND status = 'pending' FOR UPDATE", [$id]);
    if ($row) {
        // CASE WHEN p_approve: con NULL cuenta como falso (rechaza).
        sys_update_where('department_members', ['id' => $id, 'status' => 'pending'], [
            'status' => $approve === true ? 'active' : 'rejected',
            'joined_at' => $approve === true ? $now : ($row['joined_at'] !== null ? iso_ts((string)$row['joined_at']) : null),
            'updated_at' => $now,
        ], $uid);
    }
    return null;
};
