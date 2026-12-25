<?php
// Quién puede leer, crear, editar y borrar en las tablas de radio. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'radio_canciones' => [
    'SELECT' => [['who' => 'any', 'using' => 'activa', 'check' => null, 'name' => 'radio_leer']],
  ],
];
