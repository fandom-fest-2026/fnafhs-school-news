<?php
// Reglas de las bandas.
// Aquí solo hay reglas: nada de base de datos ni de HTTP.
declare(strict_types=1);

const BANDA_NOMBRE_MIN = 3;
const BANDA_INTEGRANTES_POR_DEFECTO = 8;

function banda_exigir_nombre(?string $nombre): void {
    if (mb_strlen(fn_btrim($nombre ?? '')) < BANDA_NOMBRE_MIN) fn_raise('El nombre del grupo debe tener al menos ' . BANDA_NOMBRE_MIN . ' caracteres.');
}

/** Todo integrante tiene un rol (instrumento) dentro de la banda. */
function banda_exigir_instrumento(?string $instrumento, string $mensaje = 'Elige tu rol en el grupo.'): void {
    if (mb_strlen(fn_btrim($instrumento ?? '')) === 0) fn_raise($mensaje);
}

function banda_tiene_cupo(int $integrantes, int $maximo): bool { return $integrantes < $maximo; }

/** El máximo no puede quedar por debajo de los integrantes que ya hay. */
function banda_exigir_maximo(?int $maximo, int $integrantes): void {
    if ($maximo !== null && $maximo < $integrantes) {
        fn_raise('El máximo de integrantes no puede ser menor que los que ya tiene el grupo.');
    }
}
