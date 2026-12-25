<?php
// Reglas de los departamentos.
// Aquí solo hay reglas: nada de base de datos ni de HTTP.
declare(strict_types=1);

/** Cargos que se pueden designar en cada departamento. */
function cargos_permitidos(string $slug): array {
    return match ($slug) {
        'consejo-estudiantil' => ['president', 'vice_president', 'council_member'],
        'equipo-computacion' => ['programmer', 'designer', 'qa_tester', 'technician', 'member'],
        'equipo-arte' => ['art_coordinator', 'artist', 'designer', 'editorial_reviewer', 'member'],
        default => ['president', 'vice_president', 'secretary', 'treasurer', 'coach', 'captain', 'member', 'coordinator', 'participant'],
    };
}

/** Cargos que dirigen un departamento: aprueban ingresos, contenido y elecciones. */
const CARGOS_DIRECTIVOS = ['president', 'vice_president'];

/** Decisiones posibles sobre una publicación de departamento. */
const DECISIONES_CONTENIDO = ['approved', 'rejected', 'published', 'archived'];
