<?php
// fnafhs_remove_department_member(p_member_id uuid) -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $id = fn_arg_uuid($a, 'p_member_id');
    if (!fn_is_admin($uid)) fn_raise('Solo un administrador puede retirar integrantes.');
    $n = $id === null ? 0 : sys_update_where('department_members', ['id' => $id, 'status' => 'active'], ['status' => 'left', 'updated_at' => fn_now_iso()], $uid);
    if ($n === 0) fn_raise('Integrante activo no encontrado.');
    return null;
};
