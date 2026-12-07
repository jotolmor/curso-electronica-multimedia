-- Migración 001: tablas de las placas (fase 2). Funciona en MariaDB 10.11 (XAMPP) y en MySQL 8.
-- Se escribió para poder aplicarse varias veces (CREATE TABLE IF NOT EXISTS): las bases creadas antes de las migraciones ya la tienen.
--
-- El documento va en LONGTEXT con CHECK (json_valid(...)) y no en una columna JSON: MySQL 8 guarda JSON en binario y
-- al leerlo reordena las claves y reescribe los números, y el documento debe salir tal como entró. En MariaDB,
-- JSON es justo esto mismo.

CREATE TABLE IF NOT EXISTS boards (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug              VARCHAR(64)  NOT NULL,                     -- el «id» del documento: lineal, samsung-bn44-00604…
  name_es           VARCHAR(200) NOT NULL,
  name_en           VARCHAR(200) NULL,
  min_plan          VARCHAR(32)  NOT NULL DEFAULT 'gratuito',  -- plan mínimo para verla (la tabla plans llega en la fase 3)
  status            ENUM('borrador', 'publicada', 'retirada') NOT NULL DEFAULT 'borrador',
  published_version INT UNSIGNED NULL,                         -- número de versión publicada; NULL si ninguna
  author            VARCHAR(100) NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY boards_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS board_versions (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  board_id    INT UNSIGNED NOT NULL,
  version     INT UNSIGNED NOT NULL,                           -- 1, 2, 3… por placa
  document    LONGTEXT     NOT NULL,
  hash        CHAR(64)     NOT NULL,                           -- SHA-256 del documento con las claves ordenadas
  uploaded_by VARCHAR(100) NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note        VARCHAR(500) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY board_versions_board_version (board_id, version),
  KEY board_versions_hash (board_id, hash),
  CONSTRAINT board_versions_board FOREIGN KEY (board_id) REFERENCES boards (id) ON DELETE RESTRICT,
  CONSTRAINT board_versions_document_json CHECK (json_valid(document))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
