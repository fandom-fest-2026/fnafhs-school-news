<?php
// Contexto «logros»: Insignias, misiones, asistencia diaria y tarjetas de personajes.
declare(strict_types=1);

return [
    'proposito' => 'Insignias, misiones, asistencia diaria y tarjetas de personajes.',
    'codigo' => [
        'dominio/reglas.php', 'infraestructura/progreso.php', 'aplicacion/reacciones.php',
    ],
    'tablas' => [
        'fnafhs_checkins', 'fnafhs_missions', 'fnafhs_mission_claims', 'fnafhs_weekly_missions',
        'fnafhs_weekly_progress', 'fnafhs_user_badges', 'fnsn_event_badges', 'fnsn_user_event_badges',
        'fnsn_character_cards', 'fnsn_user_cards',
    ],
    'casos_de_uso' => [
        'fnafhs_progress', 'fnafhs_claim_mission', 'fnafhs_weekly_mission_track', 'fnsn_award_event_badge',
        'fnsn_open_character_pack',
    ],
    'reacciones' => [
        'fnafhs_checkins:after_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_badge_seven_day_checkin($new); },
            static function (?array &$new, ?array $old, ?string $uid): void { hk_award_checkin_streak($new); },
        ],
        'articles:after_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { if (($new['status'] ?? null) === 'published') hk_badge_first_published_article($new); },
            static function (?array &$new, ?array $old, ?string $uid): void { hk_award_first_article($new, null); },
        ],
        'articles:after_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { if (fn_changed($old, $new, 'status') && ($new['status'] ?? null) === 'published') hk_badge_first_published_article($new); },
            static function (?array &$new, ?array $old, ?string $uid): void { if (fn_changed($old, $new, 'status')) hk_award_first_article($new, $old); },
        ],
        'fnafhs_fanart_entries:after_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { if (($new['status'] ?? null) === 'approved') hk_badge_approved_fanart($new); },
        ],
        'fnafhs_fanart_entries:after_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { if (fn_changed($old, $new, 'status') && ($new['status'] ?? null) === 'approved') hk_badge_approved_fanart($new); },
        ],
        'fnafhs_poll_votes:after_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_badge_five_poll_votes($new); },
        ],
    ],
];
