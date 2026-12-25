<?php
// Quién puede leer, crear, editar y borrar en las tablas de bandas. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'bands' => [
    'DELETE' => [['who' => 'auth', 'using' => '(leader_id = @uid)', 'check' => null, 'name' => 'bands_delete']],
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'bands_select']],
    'UPDATE' => [['who' => 'auth', 'using' => '(leader_id = @uid)', 'check' => '(leader_id = @uid)', 'name' => 'bands_update']],
  ],
  'band_members' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'band_members_select']],
  ],
  'band_join_requests' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND (status = \'pending\') AND (NOT (EXISTS ( SELECT 1
   FROM band_members bm
  WHERE (bm.user_id = @uid)))) AND (EXISTS ( SELECT 1
   FROM bands b
  WHERE ((b.id = band_join_requests.band_id) AND (b.is_open = true) AND (( SELECT count(*) AS count
           FROM band_members bm
          WHERE (bm.band_id = b.id)) < b.max_members)))))', 'name' => 'Users create own band requests']],
    'SELECT' => [['who' => 'auth', 'using' => '((user_id = @uid) OR (EXISTS ( SELECT 1
   FROM bands b
  WHERE ((b.id = band_join_requests.band_id) AND (b.leader_id = @uid)))))', 'check' => null, 'name' => 'Users read own or leader band requests']],
  ],
];
