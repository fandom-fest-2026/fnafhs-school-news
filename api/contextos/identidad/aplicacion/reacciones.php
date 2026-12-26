<?php
// Lo que pasa en identidad cuando cambia un perfil o se crea una cuenta.
declare(strict_types=1);

/** fnafhs_protect_profile_role (errcode 42501) */
function hk_protect_profile_role(array $new, array $old, ?string $uid): void {
    if (fn_changed($old, $new, 'role') && $uid !== null) {
        fn_raise('No puedes cambiar tu rol', '42501');
    }
}

/** copiar_nombre_a_auth: guarda display_name en usuarios.datos (antes auth.users.raw_user_meta_data). */
function hk_copiar_nombre_a_auth(array $new): void {
    $u = q_one('SELECT datos FROM usuarios WHERE id = ? FOR UPDATE', [$new['id']]);
    if (!$u) return;
    $datos = ($u['datos'] !== null && $u['datos'] !== '') ? json_decode((string)$u['datos'], true) : null;
    if (!is_array($datos)) $datos = [];
    $username = $new['username'] ?? null;
    $datos['display_name'] = ($username !== null && $username !== '') ? $username : ($new['character_name'] ?? null);
    q('UPDATE usuarios SET datos = ? WHERE id = ?', [json_encode((object)$datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $new['id']]);
}

/**
 * handle_new_user (trigger on_auth_user_created de auth.users): crea el perfil. Lo llama auth_signup() justo después
 * de insertar en `usuarios` (dentro de la misma transacción). $meta = lo que era raw_user_meta_data.
 */
function handle_new_user(string $userId, string $email, array $meta): void {
    $u = $meta['username'] ?? null;
    if (is_bool($u)) $u = $u ? 'true' : 'false';
    elseif (is_array($u)) $u = json_encode($u, JSON_UNESCAPED_UNICODE);
    elseif ($u !== null) $u = (string)$u;
    $username = ($u !== null && $u !== '') ? $u : 'estudiante_' . substr($userId, 0, 8);
    // En Supabase el trigger corría en el alta (sin sesión), así que auth.uid() era NULL.
    sys_insert('profiles', ['id' => $userId, 'username' => $username], null);
}
