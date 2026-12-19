<?php
// fnafhs_request_department_membership(p_department_slug text) -> uuid  [SECURITY DEFINER]
// ON CONFLICT (department_id,user_id) DO UPDATE ... WHERE status IN ('rejected','left') RETURNING id
//  -> SELECT ... FOR UPDATE; si no existe se inserta, si está rechazada/retirada se reabre, si no, no hay id.
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $slug = fn_arg_text($a, 'p_department_slug');
    if ($uid === null) fn_raise('Debes iniciar sesion.');
    $d = q_one('SELECT * FROM departments WHERE slug = ?', [$slug]);
    if (!$d) fn_raise('Departamento no encontrado.');
    if ($d['join_mode'] === 'admin_only') fn_raise('Este departamento solo admite designaciones del administrador.');
    if (q_val("SELECT 1 FROM department_members WHERE department_id = ? AND user_id = ? AND status = 'active'", [$d['id'], $uid])) {
        fn_raise('Ya eres integrante de este departamento.');
    }
    $now = fn_now_iso();
    $ex = q_one('SELECT * FROM department_members WHERE department_id = ? AND user_id = ? FOR UPDATE', [$d['id'], $uid]);
    $id = null;
    if (!$ex) {
        $id = sys_insert('department_members', ['department_id' => $d['id'], 'user_id' => $uid, 'role' => 'member', 'status' => 'pending', 'updated_at' => $now], $uid)['id'];
    } elseif (in_array($ex['status'], ['rejected', 'left'], true)) {
        sys_update_where('department_members', ['id' => $ex['id']], ['role' => 'member', 'status' => 'pending', 'appointed_by' => null, 'updated_at' => $now], $uid);
        $id = $ex['id'];
    }
    if ($id === null) fn_raise('Ya existe una solicitud pendiente.');
    return $id;
};
