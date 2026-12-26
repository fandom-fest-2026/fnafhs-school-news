<?php
// Reglas del rol escolar.
// Aquí solo hay reglas: nada de base de datos ni de HTTP.
declare(strict_types=1);

const SEGUNDOS_ENTRE_MENSAJES = 5;
const CARAS_DEL_DADO = 20;

/** Algunos grados de la ficha solo los puede elegir quien integra ese departamento. Devuelve su slug, o null si es libre. */
function departamento_exigido_por_grado(string $grado): ?string {
    return match (mb_strtolower(trim($grado, ' '), 'UTF-8')) {
        'consejo estudiantil' => 'consejo-estudiantil',
        'equipo de computación', 'equipo de computacion' => 'equipo-computacion',
        default => null,
    };
}
