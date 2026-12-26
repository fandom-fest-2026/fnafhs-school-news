<?php
// Quién puede leer, crear, editar y borrar en las tablas de logros. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'fnafhs_checkins' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND (checkin_date = UTC_DATE()))', 'name' => 'fnafhs_checkins_insert'], ['who' => 'auth', 'using' => null, 'check' => '(user_id = @uid)', 'name' => 'users record own checkins']],
    'SELECT' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'fnafhs_checkins_own'], ['who' => 'auth', 'using' => '((user_id = @uid) OR (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'check' => null, 'name' => 'users read own checkins']],
  ],
  'fnafhs_missions' => [
    'DELETE' => [['who' => 'any', 'using' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'check' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'name' => 'misiones admin']],
    'INSERT' => [['who' => 'any', 'using' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'check' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'name' => 'misiones admin']],
    'SELECT' => [['who' => 'any', 'using' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'check' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'name' => 'misiones admin'], ['who' => 'any', 'using' => 'active', 'check' => null, 'name' => 'misiones visibles']],
    'UPDATE' => [['who' => 'any', 'using' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'check' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'name' => 'misiones admin']],
  ],
  'fnafhs_mission_claims' => [
    'SELECT' => [['who' => 'any', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'ver mis reclamos']],
  ],
  'fnafhs_weekly_missions' => [
    'SELECT' => [['who' => 'auth', 'using' => '(active = true)', 'check' => null, 'name' => 'weekly_missions_read']],
  ],
  'fnafhs_weekly_progress' => [
    'SELECT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => null, 'name' => 'weekly_progress_read']],
  ],
  'fnafhs_user_badges' => [
    'DELETE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => null, 'name' => 'admins revoke badges']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') AND (awarded_by = @uid))', 'name' => 'admins award badges']],
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'fnafhs_badges_read'], ['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'public can view earned badges']],
  ],
  'fnsn_event_badges' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'ver_insignias']],
  ],
  'fnsn_user_event_badges' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'ver_entregas']],
  ],
  'fnsn_character_cards' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'fnsn_cards_catalog_read']],
  ],
  'fnsn_user_cards' => [
    'SELECT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => null, 'name' => 'fnsn_user_cards_owner_read']],
  ],
];
