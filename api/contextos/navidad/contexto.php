<?php
// Contexto «navidad»: Especial de Navidad: contenido sorpresa que se abre en su fecha.
declare(strict_types=1);

return [
    'proposito' => 'Especial de Navidad: contenido sorpresa que se abre en su fecha.',
    'codigo' => [
        'infraestructura/secreto.php',
    ],
    'tablas' => [
        'christmas_secret', 'christmas_secret_respaldo',
    ],
    'casos_de_uso' => [
        'get_christmas_content', 'is_christmas_test_user',
    ],
];
