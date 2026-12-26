<?php
// Quién puede leer, crear, editar y borrar en las tablas de administracion. Salieron de las políticas RLS de Supabase.
// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.
return [
  'fnafhs_analytics' => [
    'INSERT' => [['who' => 'any', 'using' => null, 'check' => '(event_date = UTC_DATE())', 'name' => 'fnafhs_analytics_insert']],
    'SELECT' => [['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => null, 'name' => 'fnafhs_analytics_admin_read']],
  ],
  'fnafhs_reports' => [
    'INSERT' => [['who' => 'auth', 'using' => null, 'check' => '(reporter_id = @uid)', 'name' => 'fnafhs_reports_insert']],
    'SELECT' => [['who' => 'auth', 'using' => '((reporter_id = @uid) OR EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\'))', 'check' => null, 'name' => 'fnafhs_reports_own_read']],
    'UPDATE' => [['who' => 'auth', 'using' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'check' => 'EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role=\'admin\')', 'name' => 'fnafhs_reports_admin_update']],
  ],
];
