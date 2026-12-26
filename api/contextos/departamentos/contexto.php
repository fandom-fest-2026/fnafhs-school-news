<?php
// Contexto «departamentos»: Clubes y departamentos: integrantes, cargos, elecciones, contenido y chat.
declare(strict_types=1);

return [
    'proposito' => 'Clubes y departamentos: integrantes, cargos, elecciones, contenido y chat.',
    'codigo' => [
        'dominio/reglas.php', 'publico.php',
    ],
    'tablas' => [
        'departments', 'department_members', 'department_content', 'department_elections', 'department_candidates',
        'department_votes', 'department_chat_messages',
    ],
    'casos_de_uso' => [
        'fnafhs_request_department_membership', 'fnafhs_review_department_member', 'fnafhs_assign_department_member',
        'fnafhs_remove_department_member', 'fnafhs_open_department_election', 'fnafhs_close_department_election',
        'fnafhs_review_department_content',
    ],
];
