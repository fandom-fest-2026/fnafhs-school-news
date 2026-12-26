<?php
// Contexto «bandas»: Bandas escolares: crearlas, unirse, salir y liderarlas.
declare(strict_types=1);

return [
    'proposito' => 'Bandas escolares: crearlas, unirse, salir y liderarlas.',
    'codigo' => [
        'dominio/reglas.php', 'aplicacion/reacciones.php',
    ],
    'tablas' => [
        'bands', 'band_members', 'band_join_requests',
    ],
    'casos_de_uso' => [
        'create_band', 'join_band', 'leave_band', 'kick_member', 'respond_band_join_request', 'set_instrument',
        'transfer_leadership',
    ],
    'reacciones' => [
        'bands:before_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_bands_guard($new); },
        ],
    ],
];
