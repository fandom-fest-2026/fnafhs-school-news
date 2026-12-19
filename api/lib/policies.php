<?php
// Generado desde las políticas RLS de Supabase (no editar a mano; ver tools/translate.py).
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'article_editorial_reviews' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((reviewer_id = @uid) AND EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=(( SELECT d.id
   FROM departments d
  WHERE (d.slug = \'equipo-arte\'))) AND dr_.user_id=@uid AND dr_.status=\'active\' AND dr_.role IN (\'art_coordinator\', \'editorial_reviewer\')))', 'name' => 'article_editorial_reviews_add']],
    'SELECT' => [['who' => 'auth', 'using' => '((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') OR EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=(( SELECT d.id
   FROM departments d
  WHERE (d.slug = \'equipo-arte\'))) AND dr_.user_id=@uid AND dr_.status=\'active\' AND dr_.role IN (\'art_coordinator\', \'editorial_reviewer\')))', 'check' => null, 'name' => 'article_editorial_reviews_read']],
  ],
  'articles' => [
    'DELETE' => [['who' => 'auth', 'using' => '(@uid = \'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => null, 'name' => 'Solo propietario elimina noticias']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((author_id = @uid) AND (status = \'pending\'))', 'name' => 'Crear noticias propias']],
    'SELECT' => [['who' => 'any', 'using' => '((status = \'published\') OR (author_id = @uid) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = @uid) AND (profiles.role = \'admin\')))))', 'check' => null, 'name' => 'Leer noticias publicadas'], ['who' => 'auth', 'using' => '((status = \'pending\') AND EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=(( SELECT d.id
   FROM departments d
  WHERE (d.slug = \'equipo-arte\'))) AND dr_.user_id=@uid AND dr_.status=\'active\' AND dr_.role IN (\'art_coordinator\', \'editorial_reviewer\')))', 'check' => null, 'name' => 'articles_editorial_review_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(((author_id = @uid) AND (status = \'pending\')) OR (@uid = \'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'check' => '(((author_id = @uid) AND (status = \'pending\')) OR (@uid = \'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'name' => 'Editar propias pendientes o propietario']],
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
  'band_members' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'band_members_select']],
  ],
  'bands' => [
    'DELETE' => [['who' => 'auth', 'using' => '(leader_id = @uid)', 'check' => null, 'name' => 'bands_delete']],
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'bands_select']],
    'UPDATE' => [['who' => 'auth', 'using' => '(leader_id = @uid)', 'check' => '(leader_id = @uid)', 'name' => 'bands_update']],
  ],
  'comment_reactions' => [
    'DELETE' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'Users delete own reactions']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(user_id = @uid)', 'name' => 'Users create own reactions']],
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'Anyone can read comment reactions']],
    'UPDATE' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => '(user_id = @uid)', 'name' => 'Users update own reactions']],
  ],
  'comment_replies' => [
    'DELETE' => [['who' => 'auth', 'using' => '(author_id = @uid)', 'check' => null, 'name' => 'Authors delete own replies']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(author_id = @uid)', 'name' => 'Authenticated users create own replies']],
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'Anyone can read comment replies']],
  ],
  'comments' => [
    'DELETE' => [['who' => 'auth', 'using' => '((author_id = @uid) OR (@uid = \'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'check' => null, 'name' => 'Eliminar comentarios propios o propietario']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((author_id = @uid) AND (EXISTS ( SELECT 1
   FROM articles
  WHERE ((articles.id = comments.article_id) AND (articles.status = \'published\')))))', 'name' => 'Crear comentarios propios']],
    'SELECT' => [['who' => 'any', 'using' => '((EXISTS ( SELECT 1
   FROM articles
  WHERE ((articles.id = comments.article_id) AND (articles.status = \'published\')))) OR (author_id = @uid) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = @uid) AND (profiles.role = \'admin\')))))', 'check' => null, 'name' => 'Leer comentarios de noticias publicadas']],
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
  'department_game_progress' => [
    'SELECT' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'Cada usuario ve su progreso de juegos']],
  ],
  'department_members' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND (role = \'member\') AND (status = \'pending\') AND (EXISTS ( SELECT 1
   FROM departments d
  WHERE ((d.id = department_members.department_id) AND (d.join_mode = \'request\')))))', 'name' => 'department_members_request']],
    'SELECT' => [['who' => 'any', 'using' => '((user_id = @uid) OR (@uid IS NOT NULL AND EXISTS(SELECT 1 FROM departments dv_ WHERE dv_.id=(department_id)) AND (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR EXISTS(SELECT 1 FROM department_members dm2_ WHERE dm2_.department_id=(department_id) AND dm2_.user_id=@uid AND dm2_.status=\'active\'))))', 'check' => null, 'name' => 'fnafhs_dept_members_select']],
  ],
  'department_roleplay_attempts' => [
    'SELECT' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'department_roleplay_attempts_select_own']],
  ],
  'department_votes' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((voter_id = @uid) AND (EXISTS ( SELECT 1
   FROM ((department_elections e
     JOIN department_members voter ON (((voter.department_id = e.department_id) AND (voter.user_id = @uid) AND (voter.status = \'active\'))))
     JOIN department_members candidate ON (((candidate.department_id = e.department_id) AND (candidate.user_id = department_votes.candidate_id) AND (candidate.status = \'active\'))))
  WHERE ((e.id = department_votes.election_id) AND (e.department_id = department_votes.department_id) AND (e.status = \'open\') AND ((UTC_TIMESTAMP(6) >= e.started_at) AND (UTC_TIMESTAMP(6) <= e.ends_at))))))', 'name' => 'department_votes_cast']],
    'SELECT' => [['who' => 'auth', 'using' => '((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') OR (voter_id = @uid) OR ((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') OR EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=(department_id) AND dr_.user_id=@uid AND dr_.status=\'active\' AND dr_.role IN (\'president\',\'vice_president\'))))', 'check' => null, 'name' => 'department_votes_read'], ['who' => 'any', 'using' => '(@uid IS NOT NULL AND EXISTS(SELECT 1 FROM departments dv_ WHERE dv_.id=(department_id)) AND (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR EXISTS(SELECT 1 FROM department_members dm2_ WHERE dm2_.department_id=(department_id) AND dm2_.user_id=@uid AND dm2_.status=\'active\')))', 'check' => null, 'name' => 'fnafhs_dept_votes_select']],
  ],
  'departments' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'departments_public_read']],
  ],
  'fnafhs_analytics' => [
    'INSERT' => [['who' => 'any', 'using' => null, 'check' => '(event_date = UTC_DATE())', 'name' => 'fnafhs_analytics_insert']],
    'SELECT' => [['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => null, 'name' => 'fnafhs_analytics_admin_read']],
  ],
  'fnafhs_checkins' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND (checkin_date = UTC_DATE()))', 'name' => 'fnafhs_checkins_insert'], ['who' => 'auth', 'using' => null, 'check' => '(user_id = @uid)', 'name' => 'users record own checkins']],
    'SELECT' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'fnafhs_checkins_own'], ['who' => 'auth', 'using' => '((user_id = @uid) OR (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'check' => null, 'name' => 'users read own checkins']],
  ],
  'fnafhs_events' => [
    'DELETE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage events'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_events_admin_all']],
    'INSERT' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage events'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_events_admin_all']],
    'SELECT' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage events'], ['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'events publicly readable'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_events_admin_all'], ['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'fnafhs_events_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage events'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_events_admin_all']],
  ],
  'fnafhs_fanart_contests' => [
    'DELETE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage contests'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_contests_admin_all']],
    'INSERT' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage contests'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_contests_admin_all']],
    'SELECT' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage contests'], ['who' => 'any', 'using' => '((status = \'open\') OR (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'check' => null, 'name' => 'contests publicly readable'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_contests_admin_all'], ['who' => 'any', 'using' => '((status <> \'draft\') OR EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\'))', 'check' => null, 'name' => 'fnafhs_contests_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage contests'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_contests_admin_all']],
  ],
  'fnafhs_fanart_entries' => [
    'DELETE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => null, 'name' => 'admins delete fanarts']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((author_id = @uid) AND (status = \'pending\') AND (EXISTS ( SELECT 1
   FROM fnafhs_fanart_contests c
  WHERE ((c.id = fnafhs_fanart_entries.contest_id) AND (c.status = \'open\') AND ((UTC_TIMESTAMP(6) >= c.starts_at) AND (UTC_TIMESTAMP(6) <= c.ends_at))))))', 'name' => 'fnafhs_fanart_entries_insert'], ['who' => 'auth', 'using' => null, 'check' => '((author_id = @uid) AND (status = \'pending\'))', 'name' => 'users submit own fanarts']],
    'SELECT' => [['who' => 'any', 'using' => '((status = \'approved\') OR (author_id = @uid) OR (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'check' => null, 'name' => 'approved fanarts and own submissions readable'], ['who' => 'any', 'using' => '((status = \'approved\') OR (author_id = @uid) OR EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\'))', 'check' => null, 'name' => 'fnafhs_fanart_entries_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins moderate fanarts'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_fanart_entries_admin_update']],
  ],
  'fnafhs_fanart_votes' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND (EXISTS ( SELECT 1
   FROM (fnafhs_fanart_entries e
     JOIN fnafhs_fanart_contests c ON ((c.id = e.contest_id)))
  WHERE ((e.id = fnafhs_fanart_votes.entry_id) AND (e.status = \'approved\') AND (c.status = \'open\') AND ((UTC_TIMESTAMP(6) >= c.starts_at) AND (UTC_TIMESTAMP(6) <= c.ends_at)) AND (e.author_id <> @uid)))))', 'name' => 'fnafhs_fanart_votes_insert'], ['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND (EXISTS ( SELECT 1
   FROM fnafhs_fanart_entries a
  WHERE ((a.id = fnafhs_fanart_votes.entry_id) AND (a.status = \'approved\')))))', 'name' => 'users vote for fanart']],
    'SELECT' => [['who' => 'auth', 'using' => '((user_id = @uid) OR (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'check' => null, 'name' => 'fanart votes readable'], ['who' => 'auth', 'using' => '((user_id = @uid) OR EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\'))', 'check' => null, 'name' => 'fnafhs_fanart_votes_read']],
  ],
  'fnafhs_mission_claims' => [
    'SELECT' => [['who' => 'any', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'ver mis reclamos']],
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
  'fnafhs_notifications' => [
    'SELECT' => [['who' => 'auth', 'using' => '(recipient_id = @uid)', 'check' => null, 'name' => 'fnafhs_notifications_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(recipient_id = @uid)', 'check' => '(recipient_id = @uid)', 'name' => 'fnafhs_notifications_update']],
  ],
  'fnafhs_poll_votes' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND (EXISTS ( SELECT 1
   FROM fnafhs_weekly_polls p
  WHERE ((p.id = fnafhs_poll_votes.poll_id) AND p.active AND ((UTC_TIMESTAMP(6) >= p.starts_at) AND (UTC_TIMESTAMP(6) <= p.ends_at))))))', 'name' => 'fnafhs_poll_votes_insert'], ['who' => 'auth', 'using' => null, 'check' => '((user_id = @uid) AND (EXISTS ( SELECT 1
   FROM fnafhs_weekly_polls p
  WHERE ((p.id = fnafhs_poll_votes.poll_id) AND (p.active = true) AND (p.starts_at <= UTC_TIMESTAMP(6)) AND (p.ends_at >= UTC_TIMESTAMP(6)) AND (fnafhs_poll_votes.option_index < JSON_LENGTH(p.options))))))', 'name' => 'users vote once']],
    'SELECT' => [['who' => 'auth', 'using' => '((user_id = @uid) OR EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\'))', 'check' => null, 'name' => 'fnafhs_poll_votes_read'], ['who' => 'auth', 'using' => '((user_id = @uid) OR (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'check' => null, 'name' => 'users read own poll votes']],
  ],
  'fnafhs_reports' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(reporter_id = @uid)', 'name' => 'fnafhs_reports_insert']],
    'SELECT' => [['who' => 'auth', 'using' => '((reporter_id = @uid) OR EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\'))', 'check' => null, 'name' => 'fnafhs_reports_own_read']],
    'UPDATE' => [['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_reports_admin_update']],
  ],
  'fnafhs_user_badges' => [
    'DELETE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => null, 'name' => 'admins revoke badges']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') AND (awarded_by = @uid))', 'name' => 'admins award badges']],
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'fnafhs_badges_read'], ['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'public can view earned badges']],
  ],
  'fnafhs_weekly_missions' => [
    'SELECT' => [['who' => 'auth', 'using' => '(active = true)', 'check' => null, 'name' => 'weekly_missions_read']],
  ],
  'fnafhs_weekly_polls' => [
    'DELETE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage polls'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_polls_admin_all']],
    'INSERT' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage polls'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_polls_admin_all']],
    'SELECT' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage polls'], ['who' => 'any', 'using' => '(((active = true) AND (starts_at <= UTC_TIMESTAMP(6)) AND (ends_at >= UTC_TIMESTAMP(6))) OR (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\'))', 'check' => null, 'name' => 'community polls readable'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_polls_admin_all'], ['who' => 'any', 'using' => '((active = true) OR EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\'))', 'check' => null, 'name' => 'fnafhs_polls_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'check' => '(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\')', 'name' => 'admins manage polls'], ['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_polls_admin_all']],
  ],
  'fnafhs_weekly_progress' => [
    'SELECT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => null, 'name' => 'weekly_progress_read']],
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
  'fnsn_character_cards' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'fnsn_cards_catalog_read']],
  ],
  'fnsn_event_badges' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'ver_insignias']],
  ],
  'fnsn_lost_items' => [
    'DELETE' => [['who' => 'auth', 'using' => '(@uid = author_id)', 'check' => null, 'name' => 'fnsn_lost_owner_delete']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(@uid = author_id)', 'name' => 'fnsn_lost_owner_insert']],
    'SELECT' => [['who' => 'any', 'using' => '((status = \'open\') OR (@uid = author_id))', 'check' => null, 'name' => 'fnsn_lost_public_read']],
    'UPDATE' => [['who' => 'auth', 'using' => '(@uid = author_id)', 'check' => '(@uid = author_id)', 'name' => 'fnsn_lost_owner_update']],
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
  'fnsn_user_cards' => [
    'SELECT' => [['who' => 'auth', 'using' => '(@uid = user_id)', 'check' => null, 'name' => 'fnsn_user_cards_owner_read']],
  ],
  'fnsn_user_event_badges' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'ver_entregas']],
  ],
  'game_factions' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'game_factions_public_read']],
  ],
  'game_scores' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'game_scores_public_read']],
  ],
  'profiles' => [
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'Perfiles visibles'], ['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'profiles_lectura_publica']],
    'UPDATE' => [['who' => 'auth', 'using' => '(id = @uid)', 'check' => '(id = @uid)', 'name' => 'Editar mi perfil']],
  ],
  'radio_canciones' => [
    'SELECT' => [['who' => 'any', 'using' => 'activa', 'check' => null, 'name' => 'radio_leer']],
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
];
