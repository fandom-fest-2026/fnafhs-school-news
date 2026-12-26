<?php
// Lo que otros contextos pueden preguntarle a identidad.
declare(strict_types=1);

const FN_ADMIN_UID = '56eed30d-24de-41e5-af65-093b9512b1f7';

/** fnafhs_is_admin(): rol admin o el usuario fijo del dueño. */
function fn_is_admin(?string $uid): bool {
    if ($uid === null) return false;
    if ($uid === FN_ADMIN_UID) return true;
    return (bool)q_val("SELECT 1 FROM profiles WHERE id = ? AND role = 'admin'", [$uid]);
}

/** fnafhs_is_community_admin() y fnafhs_dept_is_admin(): solo el rol admin. */
function fn_is_community_admin(?string $uid): bool {
    if ($uid === null) return false;
    return (bool)q_val("SELECT 1 FROM profiles WHERE id = ? AND role = 'admin'", [$uid]);
}
