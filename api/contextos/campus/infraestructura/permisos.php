<?php
// Quién puede leer, crear, editar y borrar en las tablas de campus. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'fnsn_student_details' => [
    'DELETE' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_details_owner_write']],
    'INSERT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_details_owner_write']],
    'SELECT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => null, 'name' => 'fnsn_details_owner_read'], ['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_details_owner_write']],
    'UPDATE' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_details_owner_write']],
  ],
  'fnsn_student_schedule' => [
    'DELETE' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_schedule_owner_all']],
    'INSERT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_schedule_owner_all']],
    'SELECT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_schedule_owner_all']],
    'UPDATE' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_schedule_owner_all']],
  ],
  'fnsn_personal_events' => [
    'DELETE' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_events_owner_all']],
    'INSERT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_events_owner_all']],
    'SELECT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_events_owner_all']],
    'UPDATE' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_events_owner_all']],
  ],
  'fnsn_quiz_results' => [
    'DELETE' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_quiz_owner_manage']],
    'INSERT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_quiz_owner_manage']],
    'SELECT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_quiz_owner_manage'], ['who' => 'any', 'using' => '(share_on_profile = true)', 'check' => null, 'name' => 'fnsn_quiz_public_shared_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => '(@uid = user_id)', 'name' => 'fnsn_quiz_owner_manage']],
  ],
  'fnsn_lost_items' => [
    'DELETE' => [['who' => 'auth', 'using' => '(@uid = author_id)', 'check' => null, 'name' => 'fnsn_lost_owner_delete']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(@uid = author_id)', 'name' => 'fnsn_lost_owner_insert']],
    'SELECT' => [['who' => 'any', 'using' => '((status = \'open\') OR (@uid = author_id))', 'check' => null, 'name' => 'fnsn_lost_public_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(@uid = author_id)', 'check' => '(@uid = author_id)', 'name' => 'fnsn_lost_owner_update']],
  ],
  'fnsn_artist_nominations' => [
    'DELETE' => [['who' => 'auth', 'using' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'check' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'name' => 'fnsn_nominations_admin_manage']],
    'INSERT' => [['who' => 'auth', 'using' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'check' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'name' => 'fnsn_nominations_admin_manage']],
    'SELECT' => [['who' => 'auth', 'using' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'check' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'name' => 'fnsn_nominations_admin_manage'], ['who' => 'any', 'using' => '(active = true)', 'check' => null, 'name' => 'fnsn_nominations_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'check' => '(EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))', 'name' => 'fnsn_nominations_admin_manage']],
  ],
  'fnsn_artist_votes' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((@uid = user_id) AND (EXISTS ( SELECT 1
   FROM fnsn_artist_nominations n
  WHERE ((n.id = fnsn_artist_votes.nomination_id) AND (n.month_key = fnsn_artist_votes.month_key) AND (n.active = true)))))', 'name' => 'fnsn_votes_insert_self']],
    'SELECT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => null, 'name' => 'fnsn_votes_read_self']],
  ],
];
