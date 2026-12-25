<?php
// Contexto «colegio»: Rol escolar (publicaciones, fichas, asistencia, misiones) y equipos con sus votaciones.
declare(strict_types=1);

return [
    'proposito' => 'Rol escolar (publicaciones, fichas, asistencia, misiones) y equipos con sus votaciones.',
    'codigo' => [
        'dominio/reglas.php', 'infraestructura/limpieza.php', 'aplicacion/reacciones.php',
    ],
    'tablas' => [
        'team_elections', 'team_votes', 'rol_posts', 'rol_sheets', 'rol_attendance', 'rol_missions',
    ],
    'casos_de_uso' => [
        'cast_team_vote', 'rol_misiones', 'rol_ranking',
    ],
    'reacciones' => [
        'profiles:before_update' => [
            // si el representante deja su equipo, se cierra la votación
            static function (?array &$new, ?array $old, ?string $uid): void { if (fn_changed($old, $new, 'team', 'team2')) hk_team_representative_departure($new, $old, $uid); },
        ],
        'rol_posts:before_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_rol_antispam($new); },
            static function (?array &$new, ?array $old, ?string $uid): void { hk_rol_preparar($new, null); },
        ],
        'rol_posts:before_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_rol_preparar($new, $old); },
        ],
        'rol_sheets:before_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_rol_sheets_check_department($new, null, $uid); },
        ],
        'rol_sheets:before_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_rol_sheets_check_department($new, $old, $uid); },
        ],
    ],
];
