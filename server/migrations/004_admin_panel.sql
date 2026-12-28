CREATE TABLE IF NOT EXISTS admin_accounts (
  user_id VARCHAR(36) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'Diretor',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  KEY idx_admin_role (role),
  CONSTRAINT fk_admin_account_user FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_permissions (
  role VARCHAR(50) NOT NULL,
  permission VARCHAR(80) NOT NULL,
  PRIMARY KEY (role, permission)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id VARCHAR(36) NULL,
  role VARCHAR(50) NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(80) NULL,
  metadata JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_admin_audit_created (created_at),
  KEY idx_admin_audit_entity (entity_type, entity_id),
  CONSTRAINT fk_admin_audit_user FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS finance_entries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  entry_type VARCHAR(20) NOT NULL,
  category VARCHAR(100) NOT NULL,
  description VARCHAR(220) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  occurred_on DATE NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Confirmado',
  reference VARCHAR(120) NULL,
  created_by VARCHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_finance_date (occurred_on),
  KEY idx_finance_type_status (entry_type, status),
  CONSTRAINT fk_finance_created_by FOREIGN KEY (created_by) REFERENCES `user` (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_content_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  content_type VARCHAR(30) NOT NULL,
  title VARCHAR(220) NOT NULL,
  body TEXT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Rascunho',
  starts_at DATETIME NULL,
  published_at DATETIME NULL,
  created_by VARCHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_admin_content_type_status (content_type, status),
  CONSTRAINT fk_admin_content_created_by FOREIGN KEY (created_by) REFERENCES `user` (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO admin_permissions (role, permission) VALUES
  ('Superadministrador', 'all'),
  ('Presidente', 'associates.read'),
  ('Presidente', 'associates.write'),
  ('Presidente', 'content.manage'),
  ('Presidente', 'users.manage'),
  ('Presidente', 'audit.read'),
  ('Vice-presidente', 'associates.read'),
  ('Vice-presidente', 'associates.write'),
  ('Vice-presidente', 'content.manage'),
  ('Tesoureiro', 'finance.read'),
  ('Tesoureiro', 'finance.write'),
  ('Tesoureiro', 'audit.read'),
  ('Secretário', 'associates.read'),
  ('Secretário', 'associates.write'),
  ('Secretário', 'content.manage'),
  ('Diretor', 'associates.read'),
  ('Diretor', 'content.manage');
