<?php
// Datos de la sorpresa de Navidad.
declare(strict_types=1);

/** is_christmas_test_user(). */
function fn_is_christmas_test_user(?string $uid): bool {
    if ($uid === null) return false;
    $t = q_one('SELECT test_user_id FROM christmas_secret WHERE id = 1');
    return $t !== null && $t['test_user_id'] !== null && $t['test_user_id'] === $uid;
}
