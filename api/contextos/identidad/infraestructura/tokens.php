<?php
// Firma y lectura de los tokens de sesión.
declare(strict_types=1);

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
