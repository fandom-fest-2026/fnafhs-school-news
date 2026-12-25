<?php
// Quién puede leer, crear, editar y borrar en las tablas de departamentos. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'departments' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'departments_public_read']],
  ],
  'department_members' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND (role = \'member\') AND (status = \'pending\') AND (EXISTS ( SELECT 1
   FROM departments d
  WHERE ((d.id = department_members.department_id) AND (d.join_mode = \'request\')))))', 'name' => 'department_members_request']],
    'SELECT' => [['who' => 'any', 'using' => '((user_id = @uid) OR (@uid IS NOT NULL AND EXISTS(SELECT 1 FROM departments dv_ WHERE dv_.id=(department_id)) AND (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR EXISTS(SELECT 1 FROM department_members dm2_ WHERE dm2_.department_id=(department_id) AND dm2_.user_id=@uid AND dm2_.status=\'active\'))))', 'check' => null, 'name' => 'fnafhs_dept_members_select']],
  ],
  'department_content' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((author_id = @uid) AND (status  IN (\'draft\', \'pending\')) AND ((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') OR EXISTS(SELECT 1 FROM department_members dm_ WHERE dm_.department_id=(department_id) AND dm_.user_id=@uid AND dm_.status=\'active\') OR ((content_type = \'proposal\') AND (EXISTS ( SELECT 1
   FROM departments d
  WHERE ((d.id = department_content.department_id) AND (d.slug = \'consejo-estudiantil\')))))))', 'name' => 'department_content_insert']],
    'SELECT' => [['who' => 'any', 'using' => '((@uid IS NOT NULL AND EXISTS(SELECT 1 FROM departments dv_ WHERE dv_.id=(department_id)) AND (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR EXISTS(SELECT 1 FROM department_members dm2_ WHERE dm2_.department_id=(department_id) AND dm2_.user_id=@uid AND dm2_.status=\'active\'))) AND ((status = \'published\') OR (author_id = @uid) OR EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR EXISTS(SELECT 1 FROM department_members dm_ WHERE dm_.department_id=(department_id) AND dm_.user_id=@uid AND dm_.status=\'active\')))', 'check' => null, 'name' => 'fnafhs_dept_content_select']],
  ],
  'department_elections' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((created_by = @uid) AND (status = \'pending\') AND (started_at IS NULL) AND (ends_at IS NULL) AND ((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') OR EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=(department_id) AND dr_.user_id=@uid AND dr_.status=\'active\' AND dr_.role IN (\'president\',\'vice_president\'))) AND (EXISTS ( SELECT 1
   FROM departments d
  WHERE ((d.id = department_elections.department_id) AND (d.join_mode = \'request\')))))', 'name' => 'department_elections_create']],
    'SELECT' => [['who' => 'any', 'using' => '(@uid IS NOT NULL AND EXISTS(SELECT 1 FROM departments dv_ WHERE dv_.id=(department_id)) AND (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR EXISTS(SELECT 1 FROM department_members dm2_ WHERE dm2_.department_id=(department_id) AND dm2_.user_id=@uid AND dm2_.status=\'active\')))', 'check' => null, 'name' => 'fnafhs_dept_elections_select']],
  ],
  'department_candidates' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((candidate_id = @uid) AND (EXISTS ( SELECT 1
   FROM (department_elections e
     JOIN department_members m ON ((m.department_id = e.department_id)))
  WHERE ((e.id = department_candidates.election_id) AND (e.status  IN (\'pending\', \'open\')) AND (m.user_id = @uid) AND (m.status = \'active\')))))', 'name' => 'department_candidates_add']],
    'SELECT' => [['who' => 'any', 'using' => '(EXISTS ( SELECT 1
   FROM department_elections e
  WHERE ((e.id = department_candidates.election_id) AND (@uid IS NOT NULL AND EXISTS(SELECT 1 FROM departments dv_ WHERE dv_.id=(e.department_id)) AND (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR EXISTS(SELECT 1 FROM department_members dm2_ WHERE dm2_.department_id=(e.department_id) AND dm2_.user_id=@uid AND dm2_.status=\'active\'))))))', 'check' => null, 'name' => 'fnafhs_dept_candidates_select']],
  ],
  'department_votes' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((voter_id = @uid) AND (EXISTS ( SELECT 1
   FROM ((department_elections e
     JOIN department_members voter ON (((voter.department_id = e.department_id) AND (voter.user_id = @uid) AND (voter.status = \'active\'))))
     JOIN department_members candidate ON (((candidate.department_id = e.department_id) AND (candidate.user_id = department_votes.candidate_id) AND (candidate.status = \'active\'))))
  WHERE ((e.id = department_votes.election_id) AND (e.department_id = department_votes.department_id) AND (e.status = \'open\') AND ((UTC_TIMESTAMP(6) >= e.started_at) AND (UTC_TIMESTAMP(6) <= e.ends_at))))))', 'name' => 'department_votes_cast']],
    'SELECT' => [['who' => 'auth', 'using' => '((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') OR (voter_id = @uid) OR ((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') OR EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=(department_id) AND dr_.user_id=@uid AND dr_.status=\'active\' AND dr_.role IN (\'president\',\'vice_president\'))))', 'check' => null, 'name' => 'department_votes_read'], ['who' => 'any', 'using' => '(@uid IS NOT NULL AND EXISTS(SELECT 1 FROM departments dv_ WHERE dv_.id=(department_id)) AND (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR EXISTS(SELECT 1 FROM department_members dm2_ WHERE dm2_.department_id=(department_id) AND dm2_.user_id=@uid AND dm2_.status=\'active\')))', 'check' => null, 'name' => 'fnafhs_dept_votes_select']],
  ],
  'department_chat_messages' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND ((char_length(TRIM(message)) >= 1) AND (char_length(TRIM(message)) <= 1000)) AND ((EXISTS ( SELECT 1
   FROM department_members dm
  WHERE ((dm.department_id = department_chat_messages.department_id) AND (dm.user_id = @uid) AND (dm.status = \'active\')))) OR (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\'))))))', 'name' => 'Enviar al chat del club']],
    'SELECT' => [['who' => 'auth', 'using' => '((EXISTS ( SELECT 1
   FROM department_members dm
  WHERE ((dm.department_id = department_chat_messages.department_id) AND (dm.user_id = @uid) AND (dm.status = \'active\')))) OR (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = @uid) AND (p.role = \'admin\')))))', 'check' => null, 'name' => 'Chat visible para integrantes y admin']],
  ],
];
