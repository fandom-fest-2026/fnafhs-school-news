<?php
// migrate_department_game_progress(p_items jsonb) -> jsonb  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    if (!array_key_exists('p_items', $a)) fn_missing_arg('p_items');
    $items = $a['p_items'];
    if ($uid === null) fn_raise('Debes iniciar sesión.');
    // jsonb_typeof(NULL) <> 'array' es NULL: con p_items null no se lanza y no hay elementos que recorrer.
    if ($items !== null && (!is_array($items) || !array_is_list($items) || count($items) > 7)) fn_raise('Formato de migración inválido.');

    $ins = fn_insert_ignore('department_game_migrations', ['user_id' => $uid, 'migrated_at' => now_utc()]);
    if (!$ins) return ['migrated' => false, 'reason' => 'already_migrated'];

    $txt = function ($item, string $k): ?string { // jsonb ->> 'k'
        if (!is_array($item) || array_is_list($item) && $item !== [] || !array_key_exists($k, $item)) return null;
        $v = $item[$k];
        if ($v === null) return null;
        if (is_bool($v)) return $v ? 'true' : 'false';
        if (is_array($v)) return json_encode($v, JSON_UNESCAPED_UNICODE);
        if (is_float($v)) return rtrim(rtrim(sprintf('%.15F', $v), '0'), '.');
        return (string)$v;
    };
    $count = 0;
    $now = now_utc();
    foreach ($items ?? [] as $item) {
        $slug = $txt($item, 'game_slug');
        if ($slug !== null && !in_array($slug, FN_GAME_SLUGS, true)) continue;
        if ($slug === null) throw new ApiError('null value in column "game_slug" of relation "department_game_progress" violates not-null constraint', 400, '23502');
        $role = mb_substr($txt($item, 'role_id') ?? '', 0, 32);
        $role = $role === '' ? null : $role;
        $xp = max(0, min(100000, fn_to_int($txt($item, 'xp')) ?? 0));
        $best = max(0, min(RECORD_MAX, fn_to_int($txt($item, 'best_score')) ?? 0));
        fn_exec('INSERT INTO department_game_progress (user_id, game_slug, role_id, xp, best_score, migrated_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE xp = GREATEST(xp, ?), best_score = GREATEST(best_score, ?), role_id = COALESCE(role_id, ?), updated_at = ?',
            [$uid, $slug, $role, $xp, $best, $now, $now, $xp, $best, $role, $now]);
        $count++;
    }
    return ['migrated' => true, 'games' => $count];
};
