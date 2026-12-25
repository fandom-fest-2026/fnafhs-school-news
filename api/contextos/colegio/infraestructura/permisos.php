<?php
// Quién puede leer, crear, editar y borrar en las tablas de colegio. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'team_elections' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'team_elections_public_read']],
  ],
  'team_votes' => [
    'DELETE' => [['who' => 'auth', 'using' => '(@uid = voter_id)', 'check' => null, 'name' => 'team_votes_delete']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((@uid = voter_id) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND ((p.team = team_votes.team) OR (p.team2 = team_votes.team))))) AND (EXISTS ( SELECT 1
   FROM profiles c
  WHERE ((c.id = team_votes.candidate_id) AND ((c.team = team_votes.team) OR (c.team2 = team_votes.team))))))', 'name' => 'team_votes_insert']],
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'team_votes_select']],
    'UPDATE' => [['who' => 'auth', 'using' => '(@uid = voter_id)', 'check' => '((@uid = voter_id) AND (EXISTS ( SELECT 1
   FROM profiles c
  WHERE ((c.id = team_votes.candidate_id) AND ((c.team = team_votes.team) OR (c.team2 = team_votes.team))))))', 'name' => 'team_votes_update']],
  ],
  'rol_posts' => [
    'DELETE' => [['who' => 'auth', 'using' => '((user_id = @uid) OR (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\')))))', 'check' => null, 'name' => 'rol_borrar']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(user_id = @uid)', 'name' => 'rol_escribir']],
    'SELECT' => [['who' => 'auth', 'using' => 'true', 'check' => null, 'name' => 'rol_leer']],
    'UPDATE' => [['who' => 'auth', 'using' => '((user_id = @uid) AND (kind = \'msg\'))', 'check' => '(user_id = @uid)', 'name' => 'rol_editar']],
  ],
  'rol_sheets' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(user_id = @uid)', 'name' => 'ficha_crear']],
    'SELECT' => [['who' => 'auth', 'using' => 'true', 'check' => null, 'name' => 'ficha_leer']],
    'UPDATE' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => '(user_id = @uid)', 'name' => 'ficha_editar']],
  ],
  'rol_attendance' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(user_id = @uid)', 'name' => 'asistencia_pasar']],
    'SELECT' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'asistencia_ver']],
  ],
  'rol_missions' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'name' => 'mision_admin']],
  ],
];
