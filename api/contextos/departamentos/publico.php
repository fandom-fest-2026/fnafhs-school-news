<?php
// Lo que otros contextos pueden preguntarle a departamentos: quién integra, quién dirige y quién puede ver.
declare(strict_types=1);

/** Cargos del Equipo de Arte que revisan contenido y noticias. */
const CARGOS_EDITORIALES = ['art_coordinator', 'editorial_reviewer'];

function fn_dept_is_admin(?string $uid): bool { return fn_is_community_admin($uid); }

/** fnafhs_dept_is_member(dept) y fnafhs_is_department_member(dept). */
function fn_dept_is_member(?string $departmentId, ?string $uid): bool {
    if ($uid === null || $departmentId === null) return false;
    return (bool)q_val("SELECT 1 FROM department_members WHERE department_id = ? AND user_id = ? AND status = 'active'", [$departmentId, $uid]);
}

function fn_is_department_member(?string $departmentId, ?string $uid): bool { return fn_dept_is_member($departmentId, $uid); }

/** fnafhs_department_role(dept, roles[]). */
function fn_department_role(?string $departmentId, array $roles, ?string $uid): bool {
    if ($uid === null || $departmentId === null || !$roles) return false;
    $in = implode(',', array_fill(0, count($roles), '?'));
    return (bool)q_val("SELECT 1 FROM department_members WHERE department_id = ? AND user_id = ? AND status = 'active' AND role IN ($in)",
        array_merge([$departmentId, $uid], array_values($roles)));
}

/** fnafhs_dept_can_view(dept). */
function fn_dept_can_view(?string $departmentId, ?string $uid): bool {
    if ($uid === null || $departmentId === null) return false;
    if (!q_val('SELECT 1 FROM departments WHERE id = ?', [$departmentId])) return false;
    return fn_dept_is_admin($uid) || fn_dept_is_member($departmentId, $uid);
}

/** fnafhs_can_manage_department(dept): admin, presidente o vicepresidente. */
function fn_can_manage_department(?string $departmentId, ?string $uid): bool {
    return fn_is_admin($uid) || fn_department_role($departmentId, CARGOS_DIRECTIVOS, $uid);
}
