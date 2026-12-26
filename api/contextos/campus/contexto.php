<?php
// Contexto «campus»: Vida personal del estudiante: ficha, horario, agenda, test, objetos perdidos y artista del mes.
declare(strict_types=1);

return [
    'proposito' => 'Vida personal del estudiante: ficha, horario, agenda, test, objetos perdidos y artista del mes.',
    'tablas' => [
        'fnsn_student_details', 'fnsn_student_schedule', 'fnsn_personal_events', 'fnsn_quiz_results',
        'fnsn_lost_items', 'fnsn_artist_nominations', 'fnsn_artist_votes',
    ],
    'vistas' => [
        // Parte pública de la ficha: la edad solo sale si la persona eligió mostrarla.
        'fnsn_student_public_details' => ['base' => 'fnsn_student_details', 'invoker' => false,
            'cols' => ['user_id', 'age' => 'CASE WHEN `show_age` THEN `age` ELSE NULL END', 'show_age', 'grade', 'department', 'interests', 'favorite_character', 'personality', 'fav_subject', 'locker', 'about']],
    ],
    'casos_de_uso' => [
        'fnsn_get_artist_vote_totals',
    ],
];
