<?php
// Contexto «juegos»: Juegos de cada departamento: partidas, experiencia, récords y ranking.
declare(strict_types=1);

return [
    'proposito' => 'Juegos de cada departamento: partidas, experiencia, récords y ranking.',
    'codigo' => [
        'dominio/reglas.php', 'aplicacion/reacciones.php',
    ],
    'tablas' => [
        'game_factions', 'game_scores', 'department_game_progress', 'department_game_daily_plays',
        'department_game_xp_events', 'department_game_migrations', 'department_roleplay_attempts',
    ],
    'vistas' => [
        'game_faction_ranking' => ['base' => 'game_factions', 'invoker' => true,
            'cols' => ['id', 'faction_type', 'faction_name', 'points', 'wins', 'updated_at']],
    ],
    'casos_de_uso' => [
        'claim_department_game_play', 'submit_game_score', 'save_department_game_best_score',
        'award_department_game_xp', 'set_department_game_role', 'record_department_roleplay_result',
        'migrate_department_game_progress',
    ],
    'reacciones' => [
        'departments:after_insert' => [
            static function (?array &$new, ?array $old, ?string $uid): void { hk_sync_game_department_faction($new); },
        ],
        'departments:after_update' => [
            static function (?array &$new, ?array $old, ?string $uid): void { if (fn_changed($old, $new, 'name')) hk_sync_game_department_faction($new); },
        ],
    ],
];
