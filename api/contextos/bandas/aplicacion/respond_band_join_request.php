<?php
// respond_band_join_request(p_request_id uuid, p_accept boolean) -> void  [SECURITY DEFINER]
// Diferencia a propósito: en Postgres "leader_id <> auth.uid()" con auth.uid() NULL no lanzaba (dejaba responder sin
// sesión). Aquí sin sesión también se rechaza con el mismo mensaje.
declare(strict_types=1);
return function (array $a, ?string $uid) {
    $reqId = fn_arg_uuid($a, 'p_request_id');
    $accept = fn_arg_bool($a, 'p_accept');
    $req = q_one('SELECT * FROM band_join_requests WHERE id = ? FOR UPDATE', [$reqId]);
    if (!$req) fn_raise('La solicitud ya no existe.');
    $b = q_one('SELECT * FROM bands WHERE id = ? FOR UPDATE', [$req['band_id']]);
    if ($uid === null || !$b || $b['leader_id'] !== $uid) fn_raise('Solo el líder puede responder esta solicitud.');
    if ($req['status'] !== 'pending') fn_raise('Esta solicitud ya fue respondida.');
    $now = fn_now_iso();
    if ($accept === true) {
        if (!(int)$b['is_open']) fn_raise('La banda ya no está reclutando integrantes.');
        if (q_val('SELECT 1 FROM band_members WHERE user_id = ?', [$req['user_id']])) fn_raise('Este usuario ya pertenece a una banda.');
        $count = (int)q_val('SELECT COUNT(*) FROM band_members WHERE band_id = ?', [$req['band_id']]);
        if (!banda_tiene_cupo($count, (int)$b['max_members'])) fn_raise('La banda ya está completa.');
        sys_insert('band_members', ['band_id' => $req['band_id'], 'user_id' => $req['user_id'], 'instrument' => $req['instrument']], $uid);
        sys_update_where('band_join_requests', ['id' => $reqId], ['status' => 'accepted', 'responded_at' => $now], $uid);
    } else {
        sys_update_where('band_join_requests', ['id' => $reqId], ['status' => 'rejected', 'responded_at' => $now], $uid);
    }
    return null;
};
