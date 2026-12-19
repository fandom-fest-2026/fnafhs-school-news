<?php
// fnafhs_assign_department_member(p_department_slug text, p_user_id uuid, p_role text = 'member') -> uuid  [SECURITY DEFINER]
// ON CONFLICT (department_id,user_id) DO UPDATE -> SELECT ... FOR UPDATE y luego insert o update (pasando por los hooks).
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $slug = fn_arg_text($a, 'p_department_slug');
    $userId = fn_arg_uuid($a, 'p_user_id');
    $role = fn_arg_text($a, 'p_role', false, 'member');
    if (!fn_is_admin($uid)) fn_raise('Solo un administrador puede designar integrantes.');
    $d = q_one('SELECT * FROM departments WHERE slug = ?', [$slug]);
    if (!$d) fn_raise('Departamento no encontrado.');
    $allowed = match ($d['slug']) {
        'consejo-estudiantil' => ['president', 'vice_president', 'council_member'],
        'equipo-computacion' => ['programmer', 'designer', 'qa_tester', 'technician', 'member'],
        'equipo-arte' => ['art_coordinator', 'artist', 'designer', 'editorial_reviewer', 'member'],
        default => ['president', 'vice_president', 'secretary', 'treasurer', 'coach', 'captain', 'member', 'coordinator', 'participant'],
    };
    // p_role NULL: "null in (...)" es NULL y "if not NULL" no lanza; luego falla el NOT NULL de role.
    if ($role !== null && !in_array($role, $allowed, true)) fn_raise('Cargo no permitido para este departamento.');
    $now = fn_now_iso();
    $ex = q_one('SELECT * FROM department_members WHERE department_id = ? AND user_id = ? FOR UPDATE', [$d['id'], $userId]);
    if ($ex) {
        sys_update_where('department_members', ['id' => $ex['id']], [
            'role' => $role, 'status' => 'active', 'appointed_by' => $uid,
            'joined_at' => $ex['joined_at'] !== null ? iso_ts((string)$ex['joined_at']) : $now, 'updated_at' => $now,
        ], $uid);
        return $ex['id'];
    }
    $key = sys_insert('department_members', [
        'department_id' => $d['id'], 'user_id' => $userId, 'role' => $role, 'status' => 'active',
        'appointed_by' => $uid, 'joined_at' => $now, 'updated_at' => $now,
    ], $uid);
    return $key['id'];
};
