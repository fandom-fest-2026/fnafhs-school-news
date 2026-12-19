-- Tablas que necesita la API PHP (se agregan a la base que ya se importó). No toca los datos existentes.
CREATE TABLE IF NOT EXISTS api_cambios (
  tabla VARCHAR(64) NOT NULL PRIMARY KEY,
  version BIGINT NOT NULL DEFAULT 1,
  actualizado DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Intentos de inicio de sesión y recuperación (para frenar abusos).
CREATE TABLE IF NOT EXISTS api_intentos (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  clave VARCHAR(190) NOT NULL,
  creado DATETIME(6) NOT NULL,
  KEY api_intentos_clave (clave, creado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Códigos de un solo uso para recuperar contraseña (se guarda solo el hash).
CREATE TABLE IF NOT EXISTS api_recuperacion (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expira DATETIME(6) NOT NULL,
  usado TINYINT(1) NOT NULL DEFAULT 0,
  KEY api_recuperacion_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Archivos subidos (reemplazo de Supabase Storage).
CREATE TABLE IF NOT EXISTS storage_objects (
  bucket VARCHAR(64) NOT NULL,
  ruta VARCHAR(512) NOT NULL,
  owner_id CHAR(36) NULL,
  tipo VARCHAR(128) NULL,
  tamano BIGINT NULL,
  creado DATETIME(6) NOT NULL,
  PRIMARY KEY (bucket, ruta(190))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
