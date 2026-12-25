<?php
// Mantiene al día el ranking cuando se crea o renombra un departamento.
declare(strict_types=1);

/** sync_game_department_faction */
function hk_sync_game_department_faction(array $new): void {
    fn_exec("INSERT INTO game_factions (id, faction_type, faction_ref, faction_name) VALUES (?, 'department', ?, ?)
             ON DUPLICATE KEY UPDATE faction_name = ?", [uuid4(), $new['id'], $new['name'], $new['name']]);
}
