<?php
// Quién puede leer, crear, editar y borrar en las tablas de identidad. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'profiles' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'Perfiles visibles'], ['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'profiles_lectura_publica']],
    'UPDATE' => [['who' => 'auth', 'using' => '(id = @uid)', 'check' => '(id = @uid)', 'name' => 'Editar mi perfil']],
  ],
];
