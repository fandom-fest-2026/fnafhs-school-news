<?php
// Quién puede leer, crear, editar y borrar en las tablas de periodico. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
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
  'article_editorial_reviews' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '((reviewer_id = @uid) AND EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=(( SELECT d.id
   FROM departments d
  WHERE (d.slug = \'equipo-arte\'))) AND dr_.user_id=@uid AND dr_.status=\'active\' AND dr_.role IN (\'art_coordinator\', \'editorial_reviewer\')))', 'name' => 'article_editorial_reviews_add']],
    'SELECT' => [['who' => 'auth', 'using' => '((EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\') OR @uid=\'56eed30d-24de-41e5-af65-093b9512b1f7\') OR EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=(( SELECT d.id
   FROM departments d
  WHERE (d.slug = \'equipo-arte\'))) AND dr_.user_id=@uid AND dr_.status=\'active\' AND dr_.role IN (\'art_coordinator\', \'editorial_reviewer\')))', 'check' => null, 'name' => 'article_editorial_reviews_read']],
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
  'comment_replies' => [
    'DELETE' => [['who' => 'auth', 'using' => '(author_id = @uid)', 'check' => null, 'name' => 'Authors delete own replies']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(author_id = @uid)', 'name' => 'Authenticated users create own replies']],
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'Anyone can read comment replies']],
  ],
  'comment_reactions' => [
    'DELETE' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => null, 'name' => 'Users delete own reactions']],
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(user_id = @uid)', 'name' => 'Users create own reactions']],
    'SELECT' => [['who' => 'any', 'using' => 'true', 'check' => null, 'name' => 'Anyone can read comment reactions']],
    'UPDATE' => [['who' => 'auth', 'using' => '(user_id = @uid)', 'check' => '(user_id = @uid)', 'name' => 'Users update own reactions']],
  ],
];
