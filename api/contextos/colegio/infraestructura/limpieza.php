<?php
// Limpieza de datos viejos del rol.
declare(strict_types=1);

/** rol_limpiar(): borra mensajes de rol de más de 90 días y asistencias viejas (lo usaba una tarea programada). */
function fn_rol_limpiar(): void {
    fn_exec('DELETE FROM rol_posts WHERE created_at < ?', [fn_utc_ago(90 * 86400)]);
    fn_exec('DELETE FROM rol_attendance WHERE day < ?', [fn_utc_date(-90)]);
}
