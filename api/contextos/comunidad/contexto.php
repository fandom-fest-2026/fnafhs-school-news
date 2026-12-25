<?php
// Contexto «comunidad»: Vida de la comunidad: eventos, concursos de fanart, encuestas, avisos y buscador.
declare(strict_types=1);

return [
    'proposito' => 'Vida de la comunidad: eventos, concursos de fanart, encuestas, avisos y buscador.',
    'codigo' => [
        'aplicacion/reacciones.php',
    ],
    'tablas' => [
        'fnafhs_events', 'fnafhs_fanart_contests', 'fnafhs_fanart_entries', 'fnafhs_fanart_votes',
        'fnafhs_weekly_polls', 'fnafhs_poll_votes', 'fnafhs_notifications',
    ],
    'casos_de_uso' => [
        'fnafhs_global_search',
    ],
    'reacciones' => [
        'comment_replies:after_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_notify_comment_reply($new, $uid); },
        ],
        'comment_reactions:after_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_notify_comment_like($new, $uid); },
        ],
        'comment_reactions:after_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { if (fn_changed($old, $new, 'reaction')) hk_notify_comment_like($new, $uid); },
        ],
        'band_join_requests:after_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_notify_band_accept($new, $old, $uid); },
        ],
        'department_members:after_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_notify_department_accept($new, null, $uid); },
        ],
        'department_members:after_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { if (fn_changed($old, $new, 'status')) hk_notify_department_accept($new, $old, $uid); },
        ],
    ],
];
