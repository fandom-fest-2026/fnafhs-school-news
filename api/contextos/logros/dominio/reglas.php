<?php
// Reglas de los logros.
// Aquí solo hay reglas: nada de base de datos ni de HTTP.
declare(strict_types=1);

/** Insignias que el sistema puede entregar solo. */
const INSIGNIAS_AUTOMATICAS = ['first_article', 'seven_day_checkin', 'community_voice', 'fanart_creator'];

/** Actividades que cuentan para las misiones de la semana. */
const ACTIVIDADES_SEMANALES = ['rol_message', 'comment', 'article', 'fanart', 'poll_vote'];

const DIAS_RACHA = 7;
const VOTOS_PARA_VOZ_DE_LA_COMUNIDAD = 5;

/** Peso de cada rareza al abrir un sobre: a mayor peso, más probable. */
function peso_rareza(?string $rareza): int {
    return ['comun' => 50, 'especial' => 28, 'raro' => 14, 'epico' => 6][$rareza] ?? 2;
}
