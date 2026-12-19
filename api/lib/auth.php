<?php
// Inicio de sesión propio (reemplazo de Supabase Auth). Usa las mismas contraseñas (hash bcrypt copiado de Supabase).
declare(strict_types=1);

const TOKEN_TTL = 60 * 60 * 24 * 30;      // 30 días
const RECOVERY_TTL = 60 * 60;             // 1 hora

function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function b64u_dec(string $s): string { return (string)base64_decode(strtr($s, '-_', '+/')); }

function secret(): string {
    $s = (string)(cfg()['secret'] ?? '');
    if (strlen($s) < 32) throw new ApiError('Falta la clave secreta del servidor.', 500);
    return $s;
}

function make_token(string $uid, string $email, string $typ = 'access', int $ttl = TOKEN_TTL): array {
    $exp = time() + $ttl;
    $body = b64u(json_encode(['sub' => $uid, 'email' => $email, 'typ' => $typ, 'iat' => time(), 'exp' => $exp]));
    $sig = b64u(hash_hmac('sha256', $body, secret(), true));
    return ['token' => "$body.$sig", 'exp' => $exp];
}

/** Devuelve los datos del token si es válido (firma, vencimiento y usuario existente), o null. */
function read_token(?string $token): ?array {
    if (!$token || substr_count($token, '.') !== 1) return null;
    [$body, $sig] = explode('.', $token);
    if (!hash_equals(b64u(hash_hmac('sha256', $body, secret(), true)), $sig)) return null;
    $d = json_decode(b64u_dec($body), true);
    if (!is_array($d) || ($d['exp'] ?? 0) < time() || empty($d['sub'])) return null;
    // Si el usuario cambió su contraseña después de emitido el token, el token deja de valer.
    $u = q_one('SELECT id, actualizado_en FROM usuarios WHERE id = ?', [$d['sub']]);
    if (!$u) return null;
    $pwChanged = q_val("SELECT JSON_UNQUOTE(JSON_EXTRACT(datos, '$.\"_pw_changed\"')) FROM usuarios WHERE id = ?", [$d['sub']]);
    if ($pwChanged && (int)$pwChanged > (int)($d['iat'] ?? 0)) return null;
    return $d;
}

function bearer(): ?string {
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!$h && function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) if (strtolower($k) === 'authorization') $h = $v;
    }
    if (preg_match('/^Bearer\s+(.+)$/i', $h, $m)) return trim($m[1]);
    return null;
}

/** Usuario actual a partir del token (null si es visitante). Un token de recuperación solo sirve para cambiar la contraseña. */
function current_token(): ?array { static $t = false; if ($t === false) $t = read_token(bearer()); return $t; }
function current_uid(): ?string { $t = current_token(); return ($t && $t['typ'] === 'access') ? $t['sub'] : null; }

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

/** Frena intentos repetidos: máximo $max por clave en $secs segundos. */
function rate_limit(string $key, int $max, int $secs): void {
    q('DELETE FROM api_intentos WHERE creado < UTC_TIMESTAMP(6) - INTERVAL 1 DAY');
    $n = (int)q_val('SELECT COUNT(*) FROM api_intentos WHERE clave = ? AND creado > UTC_TIMESTAMP(6) - INTERVAL ? SECOND', [$key, $secs]);
    if ($n >= $max) throw new ApiError('Demasiados intentos. Espera unos minutos y vuelve a probar.', 429, 'over_request_rate_limit');
    q('INSERT INTO api_intentos (clave, creado) VALUES (?, UTC_TIMESTAMP(6))', [$key]);
}

function client_ip(): string { return (string)($_SERVER['REMOTE_ADDR'] ?? '0'); }

function norm_email($e): string {
    $e = strtolower(trim((string)$e));
    if (!filter_var($e, FILTER_VALIDATE_EMAIL)) throw new ApiError('Unable to validate email address: invalid format', 400, 'validation_failed');
    return $e;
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
    if (strlen($pass) < 6) throw new ApiError('Password should be at least 6 characters.', 422, 'weak_password');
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
        if (strlen($p) < 6) throw new ApiError('Password should be at least 6 characters.', 422, 'weak_password');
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

function send_recovery_mail(string $to, string $link): void {
    $from = (string)(cfg()['mail_from'] ?? '');
    $subject = '=?UTF-8?B?' . base64_encode('Restablece tu contraseña de FNAFHS School News') . '?=';
    $body = "Hola,\r\n\r\nPediste cambiar tu contraseña de FNAFHS School News. Abre este enlace (vale por 1 hora):\r\n\r\n$link\r\n\r\nSi no lo pediste, ignora este correo.\r\n";
    $headers = "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n" . ($from ? "From: FNAFHS School News <$from>\r\n" : '');
    if (!empty(cfg()['mail_log'])) { file_put_contents((string)cfg()['mail_log'], "$to $link\n", FILE_APPEND); return; }
    if (!@mail($to, $subject, $body, $headers, $from ? "-f$from" : '')) error_log('[fnafhs api] no se pudo enviar el correo de recuperación');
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
