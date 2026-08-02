-- =====================================================
-- ControlBloque · UNAM — Esquema MySQL
-- Ejecuta este archivo en phpMyAdmin:
--   Selecciona tu base de datos → pestaña SQL → pegar y ejecutar
-- =====================================================

SET NAMES utf8mb4;
SET time_zone = '-06:00'; -- Hora de México (ajusta si es necesario)

-- ── Cursos ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cursos (
  id          VARCHAR(36)  NOT NULL PRIMARY KEY,
  nombre      VARCHAR(255) NOT NULL,
  activo      TINYINT(1)   NOT NULL DEFAULT 1,
  createdAt   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  updatedAt   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Registros de niños ────────────────────────────────
CREATE TABLE IF NOT EXISTS registros (
  id                VARCHAR(36)          NOT NULL PRIMARY KEY,
  cursoId           VARCHAR(36)          NOT NULL,
  cursoNombre       VARCHAR(255),
  nombres           VARCHAR(255),
  apellidos         VARCHAR(255),
  nombreCompleto    VARCHAR(255),
  tutorNombre       VARCHAR(255),
  edad              TINYINT UNSIGNED,
  sexo              CHAR(1),
  numeroEmergencia  VARCHAR(30),
  documentacion     ENUM('si','no')      DEFAULT 'no',
  foto              LONGTEXT,            -- base64 de la foto (opcional)
  estado            ENUM('pendiente','entregado') DEFAULT 'pendiente',
  fechaRegistro     VARCHAR(50),         -- ISO 8601
  fechaEntrada      VARCHAR(50),
  fechaEntrega      VARCHAR(50),
  createdAt         TIMESTAMP            DEFAULT CURRENT_TIMESTAMP,
  updatedAt         TIMESTAMP            DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_curso     (cursoId),
  INDEX idx_nombre    (nombreCompleto),
  INDEX idx_estado    (estado),
  INDEX idx_updated   (updatedAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Cursos de ejemplo (opcional, puedes borrar estas líneas) ──
INSERT IGNORE INTO cursos (id, nombre) VALUES
  ('curso-marketing',    'Marketing para niños'),
  ('curso-mecatronica',  'Mecatrónica básica para la sustentación'),
  ('curso-3d',           'Modelado 3D para videojuegos'),
  ('curso-ia',           'Entrena tu primer IA con imágenes'),
  ('curso-allende',      'Qué hay más allá?'),
  ('curso-binaria',      'Misión Binaria'),
  ('curso-python',       'Python');
