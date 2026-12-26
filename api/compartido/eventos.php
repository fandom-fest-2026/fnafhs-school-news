<?php
// Avisa a los contextos cuando cambia una tabla (equivale a los triggers que había en Supabase).
// consultas.php llama a hook() antes y después de cada insert/update/delete, y cada contexto declara en su contexto.php
// a qué reacciona. $new y $old son filas en formato MySQL. Los "before" pueden cambiar $new o lanzar ApiError.
// Orden: el de CONTEXTOS y, dentro de cada contexto, el de su lista (el mismo que tenían los triggers en Postgres).
// "UPDATE OF col" se imita con fn_changed(): solo cuenta si la columna cambió de valor.
declare(strict_types=1);

/** true si alguna de las columnas cambió entre $old y $new (IS DISTINCT FROM). */
function fn_changed(?array $old, ?array $new, string ...$cols): bool {
    foreach ($cols as $c) {
        $a = $old[$c] ?? null;
        $b = $new[$c] ?? null;
        if (($a === null) !== ($b === null)) return true;
        if ($a !== null && (string)$a !== (string)$b) return true;
    }
    return false;
}

/** Reacciones de todos los contextos: 'tabla:momento' => lista de funciones, en orden. */
function reacciones(): array {
    static $todas = null;
    if ($todas === null) {
        $todas = [];
        foreach (contextos() as $ficha) {
            foreach ($ficha['reacciones'] ?? [] as $evento => $funciones) {
                foreach ($funciones as $f) $todas[$evento][] = $f;
            }
        }
    }
    return $todas;
}

function hook(string $t, string $event, ?array &$new, ?array $old, ?string $uid): void {
    foreach (reacciones()["$t:$event"] ?? [] as $reaccion) $reaccion($new, $old, $uid);
}
