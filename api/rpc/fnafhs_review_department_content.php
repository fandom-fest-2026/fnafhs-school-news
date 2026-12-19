<?php
// fnafhs_review_department_content(p_content_id uuid, p_decision text, p_note text = '') -> void  [SECURITY DEFINER]
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $id = fn_arg_uuid($a, 'p_content_id');
    $decision = fn_arg_text($a, 'p_decision');
    $note = fn_arg_text($a, 'p_note', false, '');
    if ($decision !== null && !in_array($decision, ['approved', 'rejected', 'published', 'archived'], true)) fn_raise('Decisión de revisión no válida.');
    $c = q_one('SELECT * FROM department_content WHERE id = ? FOR UPDATE', [$id]);
    if (!$c) fn_raise('Publicación no encontrada.');
    $dept = $c['department_id'];
    $isArt = (bool)q_val("SELECT 1 FROM departments WHERE id = ? AND slug = 'equipo-arte'", [$dept]);
    if (!(fn_is_admin($uid) || fn_can_manage_department($dept, $uid) || ($isArt && fn_department_role($dept, ['art_coordinator', 'editorial_reviewer'], $uid)))) {
        fn_raise('No tienes permiso para revisar esta publicación.');
    }
    $now = fn_now_iso();
    sys_update_where('department_content', ['id' => $id], [
        'status' => $decision, 'reviewer_id' => $uid, 'review_note' => mb_substr($note ?? '', 0, 1000), 'reviewed_at' => $now,
        'published_at' => $decision === 'published' ? $now : ($c['published_at'] !== null ? iso_ts((string)$c['published_at']) : null),
        'updated_at' => $now,
    ], $uid);
    return null;
};
