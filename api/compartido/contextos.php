<?php
// Registro de contextos (dominios) de la API. Cada contexto se describe en contextos/<nombre>/contexto.php:
//   proposito     para qué existe, en una frase
//   codigo        archivos que se cargan siempre (reglas, funciones públicas, reacciones)
//   tablas        tablas de las que es dueño (cada tabla tiene un solo dueño)
//   vistas        lecturas armadas sobre sus tablas
//   casos_de_uso  lo que se puede pedir por /api/rpc/<nombre>; cada uno está en aplicacion/<nombre>.php
//   reacciones    qué hace cuando cambia una tabla: 'tabla:momento' => [funciones]
declare(strict_types=1);

/** El orden importa: si dos contextos reaccionan al mismo cambio, va primero el que está antes en esta lista. */
const CONTEXTOS = [
    'identidad', 'periodico', 'comunidad', 'logros', 'bandas', 'departamentos', 'juegos',
    'colegio', 'campus', 'navidad', 'radio', 'administracion', 'archivos',
];

function contexto_dir(string $nombre): string { return dirname(__DIR__) . '/contextos/' . $nombre; }

/** Fichas de todos los contextos: nombre => contenido de contexto.php. */
function contextos(): array {
    static $fichas = null;
    if ($fichas === null) {
        $fichas = [];
        foreach (CONTEXTOS as $nombre) $fichas[$nombre] = require contexto_dir($nombre) . '/contexto.php';
    }
    return $fichas;
}

/** Carga el código de cada contexto (los casos de uso y los permisos se cargan solo cuando se necesitan). */
function cargar_contextos(): void {
    foreach (contextos() as $nombre => $ficha) {
        foreach ($ficha['codigo'] ?? [] as $archivo) require_once contexto_dir($nombre) . '/' . $archivo;
    }
}

/** Contexto dueño de una tabla, o null. */
function contexto_de_tabla(string $tabla): ?string {
    static $duenos = null;
    if ($duenos === null) {
        $duenos = [];
        foreach (contextos() as $nombre => $ficha) foreach ($ficha['tablas'] ?? [] as $t) $duenos[$t] = $nombre;
    }
    return $duenos[$tabla] ?? null;
}

/** Permisos de una tabla, tal como los define su contexto. Sin permisos definidos, nadie entra. */
function permisos_de_tabla(string $tabla): array {
    static $permisos = [];
    $nombre = contexto_de_tabla($tabla);
    if ($nombre === null) return [];
    if (!isset($permisos[$nombre])) {
        $archivo = contexto_dir($nombre) . '/infraestructura/permisos.php';
        $permisos[$nombre] = is_file($archivo) ? require $archivo : [];
    }
    return $permisos[$nombre][$tabla] ?? [];
}

/** Vistas de todos los contextos: nombre => definición. */
function vistas(): array {
    static $vistas = null;
    if ($vistas === null) {
        $vistas = [];
        foreach (contextos() as $ficha) $vistas += $ficha['vistas'] ?? [];
    }
    return $vistas;
}

/** Caso de uso (función) que atiende /api/rpc/<nombre>, o null si no existe. */
function caso_de_uso(string $nombre): ?callable {
    foreach (contextos() as $contexto => $ficha) {
        if (in_array($nombre, $ficha['casos_de_uso'] ?? [], true)) return require contexto_dir($contexto) . "/aplicacion/$nombre.php";
    }
    return null;
}

/** Ejecuta un caso de uso desde otro (p. ej. record_department_roleplay_result llama a submit_game_score). */
function fn_call_rpc(string $name, array $args, ?string $uid) {
    $fn = caso_de_uso($name);
    if ($fn === null) throw new ApiError('RPC inválido.', 404, 'PGRST202');
    return $fn($args, $uid);
}
