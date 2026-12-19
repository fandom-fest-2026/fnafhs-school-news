<?php
// fnafhs_global_search(q text) -> TABLE(kind, id, title, detail, href)  [SECURITY INVOKER: políticas de lectura del usuario]
// ILIKE -> LOWER(col) LIKE LOWER(patrón) porque la intercalación es utf8mb4_bin.
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $term = fn_arg_text($a, 'q');
    if ($term === null || mb_strlen(trim($term, ' ')) < 2) return [];
    $pat = mb_strtolower('%' . mb_substr(trim($term, ' '), 0, 60) . '%', 'UTF-8');
    $out = [];
    $pa = policy_expr('articles', 'SELECT', 'using', $uid);
    foreach (q("SELECT id, title, COALESCE(subtitle, LEFT(content, 100), '') AS detail FROM articles
                WHERE $pa AND status = 'published' AND (LOWER(title) LIKE ? OR LOWER(subtitle) LIKE ? OR LOWER(content) LIKE ?)
                ORDER BY created_at IS NOT NULL, created_at DESC LIMIT 5", [$pat, $pat, $pat])->fetchAll() as $r) {
        $out[] = ['kind' => 'noticia', 'id' => $r['id'], 'title' => $r['title'], 'detail' => $r['detail'], 'href' => '#noticias'];
    }
    $pp = policy_expr('profiles', 'SELECT', 'using', $uid);
    foreach (q("SELECT id, COALESCE(NULLIF(character_name, ''), username) AS title, CONCAT('@', username) AS detail FROM profiles
                WHERE $pp AND (LOWER(username) LIKE ? OR LOWER(character_name) LIKE ?) ORDER BY username LIMIT 5", [$pat, $pat])->fetchAll() as $r) {
        $out[] = ['kind' => 'usuario', 'id' => $r['id'], 'title' => $r['title'], 'detail' => $r['detail'], 'href' => '#perfil'];
    }
    $pb = policy_expr('bands', 'SELECT', 'using', $uid);
    foreach (q("SELECT id, name, COALESCE(genre, 'Banda escolar') AS detail FROM bands WHERE $pb AND LOWER(name) LIKE ?
                ORDER BY created_at DESC LIMIT 5", [$pat])->fetchAll() as $r) {
        $out[] = ['kind' => 'banda', 'id' => $r['id'], 'title' => $r['name'], 'detail' => $r['detail'], 'href' => '#bandas'];
    }
    $pd = policy_expr('departments', 'SELECT', 'using', $uid);
    foreach (q("SELECT id, name, description FROM departments WHERE $pd AND (LOWER(name) LIKE ? OR LOWER(slug) LIKE ?)
                ORDER BY name LIMIT 5", [$pat, $pat])->fetchAll() as $r) {
        $out[] = ['kind' => 'departamento', 'id' => $r['id'], 'title' => $r['name'], 'detail' => $r['description'], 'href' => '#colegio'];
    }
    return $out;
};
