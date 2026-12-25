<?php
// Frena intentos repetidos de inicio de sesión, registro y recuperación.
declare(strict_types=1);

/** Frena intentos repetidos: máximo $max por clave en $secs segundos. */
function rate_limit(string $key, int $max, int $secs): void {
    q('DELETE FROM api_intentos WHERE creado < UTC_TIMESTAMP(6) - INTERVAL 1 DAY');
    $n = (int)q_val('SELECT COUNT(*) FROM api_intentos WHERE clave = ? AND creado > UTC_TIMESTAMP(6) - INTERVAL ? SECOND', [$key, $secs]);
    if ($n >= $max) throw new ApiError('Demasiados intentos. Espera unos minutos y vuelve a probar.', 429, 'over_request_rate_limit');
    q('INSERT INTO api_intentos (clave, creado) VALUES (?, UTC_TIMESTAMP(6))', [$key]);
}

function client_ip(): string { return (string)($_SERVER['REMOTE_ADDR'] ?? '0'); }
