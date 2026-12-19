<?php
// fnafhs_review_article_editorial(p_article_id uuid, p_decision text, p_note text = '') -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $articleId = fn_arg_uuid($a, 'p_article_id');
    $decision = fn_arg_text($a, 'p_decision');
    $note = fn_arg_text($a, 'p_note', false, '');
    if ($decision !== null && !in_array($decision, ['approved', 'rejected', 'changes_requested'], true)) fn_raise('Dictamen editorial no válido.');
    $artDept = q_val("SELECT id FROM departments WHERE slug = 'equipo-arte'");
    if (!(fn_is_admin($uid) || fn_department_role($artDept === null ? null : (string)$artDept, ['art_coordinator', 'editorial_reviewer'], $uid))) {
        fn_raise('Solo el Equipo de Arte autorizado puede revisar el periódico.');
    }
    $art = q_one('SELECT status FROM articles WHERE id = ? FOR UPDATE', [$articleId]);
    if (!$art) fn_raise('Artículo no encontrado.');
    sys_insert('article_editorial_reviews', [
        'article_id' => $articleId, 'reviewer_id' => $uid, 'decision' => $decision, 'note' => mb_substr($note ?? '', 0, 1000),
    ], $uid);
    if ($decision === 'approved') sys_update_where('articles', ['id' => $articleId], ['status' => 'published'], $uid);
    elseif ($decision === 'rejected') sys_update_where('articles', ['id' => $articleId], ['status' => 'rejected'], $uid);
    return null;
};
