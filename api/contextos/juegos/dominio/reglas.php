<?php
// Reglas de los juegos de departamento.
// Aquí solo hay reglas: nada de base de datos ni de HTTP.
declare(strict_types=1);

/** Departamentos que tienen juego. */
const FN_GAME_SLUGS = ['consejo-estudiantil', 'equipo-computacion', 'equipo-arte', 'club-ciencias', 'equipo-deportes', 'club-literatura', 'teatro-expresion'];

const XP_MAX_POR_PREMIO = 50;
const XP_LIMITE_DIARIO = 250;
const RECORD_MAX = 10000000;
const PUNTUACION_MAX = 1000000;

/** Puntaje de cada opción (3 misiones x 3 opciones). Debe coincidir con ROLEPLAY_AREAS de department-games.js. */
const PUNTAJES_ROL = [
    'consejo-estudiantil' => [10, 8, 2, 10, 8, 3, 10, 8, 1],
    'equipo-computacion' => [10, 8, 1, 10, 8, 0, 10, 9, 0],
    'equipo-arte' => [10, 8, 0, 10, 8, 2, 10, 8, 0],
    'club-ciencias' => [10, 8, 0, 10, 8, 0, 10, 8, 0],
    'equipo-deportes' => [10, 8, 0, 10, 8, 0, 10, 8, 1],
    'club-literatura' => [10, 8, 1, 10, 8, 2, 10, 8, 2],
    'teatro-expresion' => [10, 8, 1, 10, 8, 0, 10, 8, 2],
];

/** Roles que se pueden elegir en el juego de cada departamento, o null si no tiene juego. */
function roles_de_juego(?string $slug): ?array {
    return match ($slug) {
        'consejo-estudiantil' => ['pres', 'tes', 'sec'],
        'equipo-computacion' => ['dev', 'qa', 'dis'],
        'equipo-arte' => ['pin', 'ilu', 'acu'],
        'club-ciencias' => ['qui', 'bio', 'fis'],
        'equipo-deportes' => ['cap', 'del', 'por'],
        'club-literatura' => ['poe', 'nov', 'cro'],
        'teatro-expresion' => ['dra', 'com', 'vil'],
        default => null,
    };
}

/** Puntos que gana el departamento por una victoria: 10 fijos y hasta 20 más según la puntuación. */
function puntos_por_victoria(int $puntuacion): int { return 10 + min(20, intdiv($puntuacion, 100)); }
