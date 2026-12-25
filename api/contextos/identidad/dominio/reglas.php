<?php
// Reglas de las cuentas: correo, contraseña y duración de las sesiones.
declare(strict_types=1);

const TOKEN_TTL = 60 * 60 * 24 * 30;      // 30 días
const RECOVERY_TTL = 60 * 60;             // 1 hora

function norm_email($e): string {
    $e = strtolower(trim((string)$e));
    if (!filter_var($e, FILTER_VALIDATE_EMAIL)) throw new ApiError('Unable to validate email address: invalid format', 400, 'validation_failed');
    return $e;
}

const CONTRASENA_MIN = 6;

function exigir_contrasena_segura(string $contrasena): void {
    if (strlen($contrasena) < CONTRASENA_MIN) throw new ApiError('Password should be at least ' . CONTRASENA_MIN . ' characters.', 422, 'weak_password');
}
