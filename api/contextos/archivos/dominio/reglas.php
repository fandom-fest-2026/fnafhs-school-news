<?php
// Reglas de los archivos: dónde se guardan, qué tipos se aceptan y hasta qué tamaño.
declare(strict_types=1);

const BUCKETS = ['article-images'];
const MAX_UPLOAD = 60 * 1024 * 1024; // 60 MB (también hay videos)
const ALLOWED_TYPES = [
    'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp', 'image/avif' => 'avif',
    'video/mp4' => 'mp4', 'video/webm' => 'webm', 'video/quicktime' => 'mov', 'video/ogg' => 'ogv',
    'audio/mpeg' => 'mp3', 'audio/ogg' => 'ogg', 'audio/wav' => 'wav', 'audio/webm' => 'weba', 'audio/mp4' => 'm4a',
];

function clean_path(string $bucket, string $path): string {
    if (!in_array($bucket, BUCKETS, true)) throw new ApiError('Bucket not found', 404, 'Bucket not found');
    $path = ltrim($path, '/');
    if ($path === '' || strlen($path) > 400 || !preg_match('#^[A-Za-z0-9._\-/]+$#', $path) || str_contains($path, '..') || str_contains($path, '//')) {
        throw new ApiError('Invalid key', 400, 'InvalidKey');
    }
    return $path;
}
