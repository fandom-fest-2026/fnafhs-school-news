<?php
// Contexto «identidad»: Cuentas y perfiles: quién es cada persona, cómo entra y qué rol tiene.
declare(strict_types=1);

return [
    'proposito' => 'Cuentas y perfiles: quién es cada persona, cómo entra y qué rol tiene.',
    'codigo' => [
        'dominio/reglas.php', 'publico.php', 'infraestructura/tokens.php', 'infraestructura/limites.php',
        'infraestructura/correo.php', 'aplicacion/sesion.php', 'aplicacion/reacciones.php',
    ],
    'tablas' => [
        'profiles', 'usuarios', 'api_intentos', 'api_recuperacion',
    ],
    'reacciones' => [
        'profiles:before_update' => [
            // nadie cambia su propio rol
            static function (?array &$new, ?array $old, ?string $uid): void { if (fn_changed($old, $new, 'role')) hk_protect_profile_role($new, $old, $uid); },
        ],
        'profiles:after_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_copiar_nombre_a_auth($new); },
        ],
        'profiles:after_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { if (fn_changed($old, $new, 'username', 'character_name')) hk_copiar_nombre_a_auth($new); },
        ],
    ],
];
