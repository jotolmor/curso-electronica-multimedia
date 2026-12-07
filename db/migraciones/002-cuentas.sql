-- Migración 002: cuentas, sesiones, lecciones, progreso, intentos de avería y planes (fase 3).
-- Solo los datos de «Datos mínimos» de docs/FASE-3.md: ni IP, ni fecha de nacimiento.
-- Al borrar un usuario se borra todo lo suyo (ON DELETE CASCADE).

CREATE TABLE users (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email             VARCHAR(254) NOT NULL,                     -- siempre en minúsculas
  password_hash     VARCHAR(255) NOT NULL,                     -- Argon2id en formato PHC
  display_name      VARCHAR(80)  NULL,
  lang              ENUM('es', 'en') NOT NULL DEFAULT 'es',
  role              ENUM('alumno', 'administrador') NOT NULL DEFAULT 'alumno',
  email_verified_at DATETIME     NULL,
  age_confirmed_at  DATETIME     NOT NULL,                     -- cuándo marcó «Tengo 14 años o más»
  privacy_version   VARCHAR(20)  NOT NULL,                     -- versión de la política de privacidad aceptada
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessions (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED NOT NULL,
  token_hash   CHAR(64)     NOT NULL,                          -- SHA-256 del token de la cookie; el token no se guarda
  device       VARCHAR(100) NULL,                              -- navegador y sistema, resumidos del User-Agent
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at   DATETIME     NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY sessions_token (token_hash),
  KEY sessions_user (user_id),
  KEY sessions_expires (expires_at),
  CONSTRAINT sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Enlaces de un solo uso que van por correo: verificar el correo y cambiar la contraseña
CREATE TABLE email_tokens (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  kind       ENUM('verificar', 'contrasena') NOT NULL,
  token_hash CHAR(64)     NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME     NOT NULL,
  used_at    DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY email_tokens_token (token_hash),
  KEY email_tokens_user (user_id, kind),
  CONSTRAINT email_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lecciones del curso (se rellenan desde apps/web/src/lessons)
CREATE TABLE lessons (
  slug       VARCHAR(64)  NOT NULL,                            -- el id de la sección: inicio, seguridad…
  position   INT UNSIGNED NOT NULL,                            -- el número del archivo: 00, 01…
  title_es   VARCHAR(200) NOT NULL,
  title_en   VARCHAR(200) NULL,
  min_plan   VARCHAR(32)  NOT NULL DEFAULT 'gratuito',
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lesson_progress (
  user_id      INT UNSIGNED NOT NULL,
  lesson_slug  VARCHAR(64)  NOT NULL,
  completed    TINYINT(1)   NOT NULL DEFAULT 0,
  completed_at DATETIME     NULL,
  answers      TEXT         NULL,                              -- respuestas de los cuestionarios, en JSON (reservado)
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, lesson_slug),
  KEY lesson_progress_lesson (lesson_slug),
  CONSTRAINT lesson_progress_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT lesson_progress_lesson FOREIGN KEY (lesson_slug) REFERENCES lessons (slug) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT lesson_progress_answers_json CHECK (answers IS NULL OR json_valid(answers))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cada diagnóstico de una avería en un laboratorio
CREATE TABLE fault_attempts (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  board_id      INT UNSIGNED NOT NULL,
  board_version INT UNSIGNED NOT NULL,
  fault_id      VARCHAR(64)  NOT NULL,
  measurements  TEXT         NULL,                             -- medidas usadas, en JSON
  diagnosis     VARCHAR(64)  NULL,                             -- componente elegido
  correct       TINYINT(1)   NOT NULL,
  repaired      TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fault_attempts_user_board (user_id, board_id),
  CONSTRAINT fault_attempts_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fault_attempts_board FOREIGN KEY (board_id) REFERENCES boards (id) ON DELETE RESTRICT,
  CONSTRAINT fault_attempts_measurements_json CHECK (measurements IS NULL OR json_valid(measurements))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Planes y suscripciones: solo «gratuito» por ahora; subscriptions queda reservada para el pago
CREATE TABLE plans (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug             VARCHAR(32)  NOT NULL,
  name_es          VARCHAR(100) NOT NULL,
  name_en          VARCHAR(100) NULL,
  price_cents      INT UNSIGNED NOT NULL DEFAULT 0,
  currency         CHAR(3)      NOT NULL DEFAULT 'EUR',
  billing_interval ENUM('ninguno', 'mes', 'año') NOT NULL DEFAULT 'ninguno',
  active           TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY plans_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO plans (slug, name_es, name_en) VALUES ('gratuito', 'Gratuito', 'Free');

CREATE TABLE subscriptions (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  plan_id     INT UNSIGNED NOT NULL,
  status      ENUM('activa', 'cancelada', 'caducada') NOT NULL,
  provider_id VARCHAR(255) NULL,                               -- id en el proveedor de pago
  starts_at   DATETIME     NOT NULL,
  ends_at     DATETIME     NULL,
  PRIMARY KEY (id),
  KEY subscriptions_user (user_id),
  CONSTRAINT subscriptions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT subscriptions_plan FOREIGN KEY (plan_id) REFERENCES plans (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
