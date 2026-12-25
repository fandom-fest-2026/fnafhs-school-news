<?php
// Errores de la API: ApiError y los equivalentes a RAISE EXCEPTION de Postgres.
declare(strict_types=1);

final class ApiError extends Exception {
    public int $status;
    public ?string $codeName;
    public function __construct(string $message, int $status = 400, ?string $codeName = null) {
        parent::__construct($message);
        $this->status = $status;
        $this->codeName = $codeName;
    }
}

/** Equivalente a RAISE EXCEPTION: mismo mensaje y código que Postgres, con el estado HTTP que daba PostgREST. */
function fn_raise(string $msg, string $code = 'P0001'): never {
    $status = 400;
    if ($code === '42501' || str_starts_with($code, '28')) $status = 403;
    throw new ApiError($msg, $status, $code);
}

/** 42501 (permiso): PostgREST respondía 401 si no había sesión y 403 si la había. */
function fn_raise_perm(string $msg, ?string $uid): never {
    throw new ApiError($msg, $uid === null ? 401 : 403, '42501');
}

function pdo_to_api(PDOException $e): ApiError {
    $info = $e->errorInfo ?? [];
    $code = (int)($info[1] ?? 0);
    if ($code === 1062) return new ApiError('duplicate key value violates unique constraint', 409, '23505');
    if ($code === 1452 || $code === 1451) return new ApiError('violates foreign key constraint', 409, '23503');
    if ($code === 1048 || $code === 1364) return new ApiError('null value violates not-null constraint', 400, '23502');
    if ($code === 1406) return new ApiError('value too long', 400, '22001');
    error_log('[fnafhs api] ' . $e->getMessage());
    return new ApiError('Error de base de datos.', 500);
}
