<?php
// Correo para restablecer la contraseña.
declare(strict_types=1);

function send_recovery_mail(string $to, string $link): void {
    $from = (string)(cfg()['mail_from'] ?? '');
    $subject = '=?UTF-8?B?' . base64_encode('Restablece tu contraseña de FNAFHS School News') . '?=';
    $body = "Hola,\r\n\r\nPediste cambiar tu contraseña de FNAFHS School News. Abre este enlace (vale por 1 hora):\r\n\r\n$link\r\n\r\nSi no lo pediste, ignora este correo.\r\n";
    $headers = "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n" . ($from ? "From: FNAFHS School News <$from>\r\n" : '');
    if (!empty(cfg()['mail_log'])) { file_put_contents((string)cfg()['mail_log'], "$to $link\n", FILE_APPEND); return; }
    if (!@mail($to, $subject, $body, $headers, $from ? "-f$from" : '')) error_log('[fnafhs api] no se pudo enviar el correo de recuperación');
}
