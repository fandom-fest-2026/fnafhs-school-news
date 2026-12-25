<?php
// Aplica las reglas de permisos (RLS). Cada contexto escribe las suyas en infraestructura/permisos.php.
declare(strict_types=1);

/** Expresión SQL que combina (OR) las políticas de un comando para el usuario actual. Devuelve '0' si nada aplica. */
function policy_expr(string $table, string $cmd, string $kind, ?string $uid): string {
    if (!empty($GLOBALS['FN_SYSTEM'])) return '1'; // funciones del servidor (SECURITY DEFINER en Supabase)
    $list = permisos_de_tabla($table)[$cmd] ?? [];
    $parts = [];
    foreach ($list as $p) {
        if ($p['who'] === 'auth' && $uid === null) continue;
        if ($p['who'] === 'anon' && $uid !== null) continue;
        $e = $p[$kind] ?? null;
        if ($kind === 'check' && $e === null) $e = $p['using']; // en Postgres, sin WITH CHECK se usa USING
        if ($e === null) continue;
        $parts[] = '(' . $e . ')';
    }
    return $parts ? '(' . implode(' OR ', $parts) . ')' : '0';
}
