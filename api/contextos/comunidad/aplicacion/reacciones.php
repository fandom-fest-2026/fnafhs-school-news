<?php
// Avisos (notificaciones) que se envían cuando pasa algo en el periódico, las bandas o los departamentos.
declare(strict_types=1);

/** fnafhs_notify_comment_reply */
function hk_notify_comment_reply(array $new, ?string $uid): void {
    $owner = q_val('SELECT author_id FROM comments WHERE id = ?', [$new['comment_id']]);
    if ($owner !== null && $owner !== $new['author_id']) {
        sys_insert('fnafhs_notifications', [
            'recipient_id' => $owner, 'actor_id' => $new['author_id'], 'kind' => 'reply',
            'message' => 'Alguien respondió a tu comentario.', 'target_type' => 'article', 'target_id' => $new['article_id'],
        ], $uid);
    }
}

/** fnafhs_notify_comment_like ("on conflict do nothing": la tabla no tiene llave única aparte del id, siempre inserta) */
function hk_notify_comment_like(array $new, ?string $uid): void {
    if (($new['reaction'] ?? null) !== 'like') return;
    $owner = q_val('SELECT author_id FROM comments WHERE id = ?', [$new['comment_id']]);
    if ($owner !== null && $owner !== $new['user_id']) {
        sys_insert('fnafhs_notifications', [
            'recipient_id' => $owner, 'actor_id' => $new['user_id'], 'kind' => 'like',
            'message' => 'A alguien le gustó tu comentario.', 'target_type' => 'article', 'target_id' => $new['article_id'],
        ], $uid);
    }
}

/** fnafhs_notify_band_accept */
function hk_notify_band_accept(array $new, array $old, ?string $uid): void {
    if (fn_changed($old, $new, 'status') && $new['status'] === 'accepted') {
        $name = q_val('SELECT name FROM bands WHERE id = ?', [$new['band_id']]);
        sys_insert('fnafhs_notifications', [
            'recipient_id' => $new['user_id'], 'kind' => 'band',
            'message' => 'Tu solicitud para unirte a ' . ($name ?? 'una banda') . ' fue aceptada.',
            'target_type' => 'band', 'target_id' => $new['band_id'],
        ], $uid);
    }
}

/** fnafhs_notify_department_accept */
function hk_notify_department_accept(array $new, ?array $old, ?string $uid): void {
    if ($new['status'] === 'active' && ($old === null || fn_changed($old, $new, 'status'))) {
        $name = q_val('SELECT name FROM departments WHERE id = ?', [$new['department_id']]);
        sys_insert('fnafhs_notifications', [
            'recipient_id' => $new['user_id'], 'kind' => 'department',
            'message' => 'Tu ingreso a ' . ($name ?? 'un departamento') . ' fue aprobado.',
            'target_type' => 'department', 'target_id' => $new['department_id'],
        ], $uid);
    }
}
