<?php
// Quién puede leer, crear, editar y borrar en las tablas de juegos. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'game_factions' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'game_factions_public_read']],
  ],
  'game_scores' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'game_scores_public_read']],
  ],
  'department_game_progress' => [
    'SELECT' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'Cada usuario ve su progreso de juegos']],
  ],
  'department_roleplay_attempts' => [
    'SELECT' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'department_roleplay_attempts_select_own']],
  ],
];
