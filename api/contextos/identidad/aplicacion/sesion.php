<?php
// Casos de uso de la cuenta: entrar, registrarse, ver y editar la cuenta, y recuperar la contraseña.
// Usa las mismas contraseñas que tenía Supabase (hash bcrypt).
declare(strict_types=1);

function user_public(array $u): array {
    $meta = json_decode((string)($u['datos'] ?? '{}'), true) ?: [];
    unset($meta['_pw_changed']);
    return [
        'id' => $u['id'],
        'aud' => 'authenticated',
        'role' => 'authenticated',
        'email' => $u['email'],
        'email_confirmed_at' => $u['email_confirmado_en'] ? iso_ts((string)$u['email_confirmado_en']) : null,
        'last_sign_in_at' => $u['ultimo_login'] ? iso_ts((string)$u['ultimo_login']) : null,
        'created_at' => $u['creado_en'] ? iso_ts((string)$u['creado_en']) : null,
        'updated_at' => $u['actualizado_en'] ? iso_ts((string)$u['actualizado_en']) : null,
        'user_metadata' => $meta,
        'app_metadata' => ['provider' => 'email', 'providers' => ['email']],
    ];
}

function session_for(array $u, string $typ = 'access'): array {
    $t = make_token($u['id'], (string)$u['email'], $typ, $typ === 'recovery' ? RECOVERY_TTL : TOKEN_TTL);
    return [
        'access_token' => $t['token'],
        'token_type' => 'bearer',
        'expires_in' => $t['exp'] - time(),
        'expires_at' => $t['exp'],
        'refresh_token' => $t['token'],
        'user' => user_public($u),
        'type' => $typ,
    ];
}

function auth_signin(array $in): array {
    $email = norm_email($in['email'] ?? '');
    $pass = (string)($in['password'] ?? '');
    rate_limit('login:' . client_ip(), 20, 600);
    rate_limit('login:' . $email, 10, 600);
    $u = q_one('SELECT * FROM usuarios WHERE email = ?', [$email]);
    if (!$u || !$u['password_hash'] || !password_verify($pass, (string)$u['password_hash'])) {
        throw new ApiError('Invalid login credentials', 400, 'invalid_credentials');
    }
    q('UPDATE usuarios SET ultimo_login = UTC_TIMESTAMP(6) WHERE id = ?', [$u['id']]);
    // Las contraseñas viejas de Supabase ($2a$) se pasan al formato actual de PHP sin que el usuario note nada.
    if (password_needs_rehash((string)$u['password_hash'], PASSWORD_BCRYPT)) {
        q('UPDATE usuarios SET password_hash = ? WHERE id = ?', [password_hash($pass, PASSWORD_BCRYPT), $u['id']]);
    }
    $u = q_one('SELECT * FROM usuarios WHERE id = ?', [$u['id']]);
    return ['session' => session_for($u), 'user' => user_public($u)];
}

function auth_signup(array $in): array {
    $email = norm_email($in['email'] ?? '');
    $pass = (string)($in['password'] ?? '');
    exigir_contrasena_segura($pass);
    $meta = is_array($in['data'] ?? null) ? $in['data'] : [];
    rate_limit('signup:' . client_ip(), 5, 3600);
    if (q_val('SELECT 1 FROM usuarios WHERE email = ?', [$email])) {
        throw new ApiError('User already registered', 422, 'user_already_exists');
    }
    $id = uuid4();
    $pdo = db();
    $pdo->beginTransaction();
    try {
        q('INSERT INTO usuarios (id, email, password_hash, email_confirmado_en, creado_en, actualizado_en, ultimo_login, datos)
           VALUES (?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), ?)',
          [$id, $email, password_hash($pass, PASSWORD_BCRYPT), json_encode((object)$meta, JSON_UNESCAPED_UNICODE)]);
        handle_new_user($id, $email, $meta);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        if ($e instanceof PDOException) throw pdo_to_api($e);
        throw $e;
    }
    $u = q_one('SELECT * FROM usuarios WHERE id = ?', [$id]);
    return ['session' => session_for($u), 'user' => user_public($u)];
}

function auth_get_user(): array {
    $t = current_token();
    if (!$t) throw new ApiError('Invalid JWT', 401, 'bad_jwt');
    $u = q_one('SELECT * FROM usuarios WHERE id = ?', [$t['sub']]);
    if (!$u) throw new ApiError('User not found', 404, 'user_not_found');
    return ['user' => user_public($u)];
}

function auth_update_user(array $in): array {
    $t = current_token();
    if (!$t) throw new ApiError('Invalid JWT', 401, 'bad_jwt');
    $u = q_one('SELECT * FROM usuarios WHERE id = ?', [$t['sub']]);
    if (!$u) throw new ApiError('User not found', 404, 'user_not_found');
    if (isset($in['password'])) {
        $p = (string)$in['password'];
        exigir_contrasena_segura($p);
        $meta = json_decode((string)($u['datos'] ?? '{}'), true) ?: [];
        $meta['_pw_changed'] = time() - 1;
        q('UPDATE usuarios SET password_hash = ?, actualizado_en = UTC_TIMESTAMP(6), datos = ? WHERE id = ?',
          [password_hash($p, PASSWORD_BCRYPT), json_encode($meta, JSON_UNESCAPED_UNICODE), $u['id']]);
        if ($t['typ'] === 'recovery') q('UPDATE api_recuperacion SET usado = 1 WHERE user_id = ?', [$u['id']]);
    }
    if (isset($in['data']) && is_array($in['data']) && $t['typ'] === 'access') {
        $meta = json_decode((string)(q_val('SELECT datos FROM usuarios WHERE id = ?', [$u['id']]) ?? '{}'), true) ?: [];
        foreach ($in['data'] as $k => $v) if ($k !== '_pw_changed') $meta[$k] = $v;
        q('UPDATE usuarios SET datos = ?, actualizado_en = UTC_TIMESTAMP(6) WHERE id = ?', [json_encode($meta, JSON_UNESCAPED_UNICODE), $u['id']]);
    }
    $u = q_one('SELECT * FROM usuarios WHERE id = ?', [$u['id']]);
    // Tras cambiar la contraseña se entrega una sesión nueva (la anterior deja de valer).
    return ['user' => user_public($u), 'session' => session_for($u)];
}

/** Envía el enlace para cambiar la contraseña. Siempre responde igual para no revelar qué correos existen. */
function auth_recover(array $in): array {
    $email = norm_email($in['email'] ?? '');
    rate_limit('recover:' . client_ip(), 5, 3600);
    rate_limit('recover:' . $email, 3, 3600);
    $u = q_one('SELECT id, email FROM usuarios WHERE email = ?', [$email]);
    if ($u) {
        $token = b64u(random_bytes(32));
        q('INSERT INTO api_recuperacion (token_hash, user_id, expira) VALUES (?, ?, UTC_TIMESTAMP(6) + INTERVAL ? SECOND)',
          [hash('sha256', $token), $u['id'], RECOVERY_TTL]);
        $base = rtrim((string)(cfg()['site_url'] ?? ''), '/');
        $redirect = (string)($in['redirectTo'] ?? '');
        // Solo se acepta volver al mismo sitio.
        if ($redirect === '' || !$base || !str_starts_with($redirect, $base)) $redirect = $base . '/';
        $link = strtok($redirect, '#') . '#fnafhs_recovery=' . $token;
        send_recovery_mail($u['email'], $link);
    }
    return ["ok" => true];
}

/** Canjea el código del enlace por una sesión de recuperación (solo sirve para poner la contraseña nueva). */
function auth_verify_recovery(array $in): array {
    $token = (string)($in['token'] ?? '');
    rate_limit('verify:' . client_ip(), 20, 600);
    $r = q_one('SELECT * FROM api_recuperacion WHERE token_hash = ? AND usado = 0 AND expira > UTC_TIMESTAMP(6)', [hash('sha256', $token)]);
    if (!$r) throw new ApiError('El enlace no es válido o ya venció. Pide uno nuevo.', 403, 'otp_expired');
    q('UPDATE api_recuperacion SET usado = 1 WHERE token_hash = ?', [$r['token_hash']]);
    $u = q_one('SELECT * FROM usuarios WHERE id = ?', [$r['user_id']]);
    if (!$u) throw new ApiError('User not found', 404, 'user_not_found');
    return ['session' => session_for($u, 'recovery'), 'user' => user_public($u)];
}
