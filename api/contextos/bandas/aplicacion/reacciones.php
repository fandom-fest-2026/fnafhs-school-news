<?php
// Lo que se revisa cuando cambia una banda.
declare(strict_types=1);

/** bands_guard */
function hk_bands_guard(array $new): void {
    $count = (int)q_val('SELECT COUNT(*) FROM band_members WHERE band_id = ?', [$new['id']]);
    banda_exigir_maximo($new['max_members'] === null ? null : (int)$new['max_members'], $count);
}
