<?php
// Carga la API completa: primero lo compartido y luego cada contexto.
declare(strict_types=1);

require_once __DIR__ . '/errores.php';
require_once __DIR__ . '/configuracion.php';
require_once __DIR__ . '/fechas.php';
require_once __DIR__ . '/base_datos.php';
require_once __DIR__ . '/http.php';
require_once __DIR__ . '/argumentos.php';
require_once __DIR__ . '/contextos.php';
require_once __DIR__ . '/esquema.php';
require_once __DIR__ . '/permisos.php';
require_once __DIR__ . '/eventos.php';
require_once __DIR__ . '/consultas.php';

cargar_contextos();
