<?php
// fnsn_open_character_pack() -> TABLE(name text, rarity text)  [SECURITY DEFINER]
// pg_advisory_xact_lock(hashtext(uid)) -> fn_xact_lock (GET_LOCK). Sorteo con peso por rareza igual que
// "ORDER BY -ln(1 - random()) / peso LIMIT 1" (carrera exponencial = probabilidad proporcional al peso).
declare(strict_types=1);
return function (array $a, ?string $uid) {
    if ($uid === null) fn_raise('Inicia sesión');
    fn_xact_lock($uid);
    $weights = ['comun' => 50, 'especial' => 28, 'raro' => 14, 'epico' => 6];
    $best = null; $bestKey = INF;
    foreach (q('SELECT id, name, rarity FROM fnsn_character_cards')->fetchAll() as $c) {
        $r = random_int(0, PHP_INT_MAX - 1) / PHP_INT_MAX; // [0, 1)
        $k = -log(1 - $r) / ($weights[$c['rarity']] ?? 2);
        if ($best === null || $k < $bestKey) { $best = $c; $bestKey = $k; }
    }
    if ($best === null) fn_raise('El catálogo está vacío');
    $n = fn_exec('UPDATE fnsn_user_cards SET copies = COALESCE(copies, 0) + 1 WHERE user_id = ? AND card_id = ?', [$uid, $best['id']]);
    if ($n === 0) fn_exec('INSERT INTO fnsn_user_cards (user_id, card_id, copies) VALUES (?, ?, 1)', [$uid, $best['id']]);
    return [['name' => (string)$best['name'], 'rarity' => (string)$best['rarity']]];
};
