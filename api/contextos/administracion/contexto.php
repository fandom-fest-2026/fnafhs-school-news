<?php
// Contexto «administracion»: Panel privado: estadísticas de visitas y reportes.
declare(strict_types=1);

return [
    'proposito' => 'Panel privado: estadísticas de visitas y reportes.',
    'tablas' => [
        'fnafhs_analytics', 'fnafhs_reports',
    ],
    'casos_de_uso' => [
        'fnafhs_admin_stats',
    ],
];
