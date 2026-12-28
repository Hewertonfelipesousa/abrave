CREATE TABLE IF NOT EXISTS finance_accounts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  bank_name VARCHAR(150) NULL,
  account_number VARCHAR(80) NULL,
  account_type VARCHAR(40) NOT NULL DEFAULT 'Conta corrente',
  opening_balance DECIMAL(12,2) NOT NULL DEFAULT 0,
  opening_balance_date DATE NULL,
  exercise_year SMALLINT UNSIGNED NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by VARCHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_finance_account_exercise (exercise_year, active),
  CONSTRAINT fk_finance_account_created_by FOREIGN KEY (created_by) REFERENCES `user` (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS finance_categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  entry_type VARCHAR(20) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_finance_category_type_name (entry_type, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS finance_approval_rules (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  entry_type VARCHAR(20) NOT NULL DEFAULT 'despesa',
  minimum_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  required_approvals TINYINT UNSIGNED NOT NULL DEFAULT 1,
  approver_permission VARCHAR(80) NOT NULL DEFAULT 'finance.write',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS finance_entry_approvals (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  entry_id BIGINT UNSIGNED NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  decision VARCHAR(20) NOT NULL,
  note VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_finance_approval_entry (entry_id, created_at),
  CONSTRAINT fk_finance_approval_entry FOREIGN KEY (entry_id) REFERENCES finance_entries (id) ON DELETE RESTRICT,
  CONSTRAINT fk_finance_approval_user FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS finance_reconciliations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  entry_id BIGINT UNSIGNED NOT NULL,
  account_id BIGINT UNSIGNED NOT NULL,
  statement_date DATE NOT NULL,
  statement_reference VARCHAR(160) NULL,
  statement_amount DECIMAL(12,2) NOT NULL,
  note VARCHAR(500) NULL,
  reconciled_by VARCHAR(36) NOT NULL,
  reconciled_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_finance_reconciliation_entry (entry_id),
  CONSTRAINT fk_finance_reconciliation_entry FOREIGN KEY (entry_id) REFERENCES finance_entries (id) ON DELETE RESTRICT,
  CONSTRAINT fk_finance_reconciliation_account FOREIGN KEY (account_id) REFERENCES finance_accounts (id) ON DELETE RESTRICT,
  CONSTRAINT fk_finance_reconciliation_user FOREIGN KEY (reconciled_by) REFERENCES `user` (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE finance_entries
  ADD COLUMN account_id BIGINT UNSIGNED NULL,
  ADD COLUMN category_id BIGINT UNSIGNED NULL,
  ADD COLUMN exercise_year SMALLINT UNSIGNED NOT NULL DEFAULT 2026,
  ADD COLUMN planned_date DATE NULL,
  ADD COLUMN payer_associate_id BIGINT UNSIGNED NULL,
  ADD COLUMN payer_name VARCHAR(180) NULL,
  ADD COLUMN beneficiary VARCHAR(180) NULL,
  ADD COLUMN payment_method VARCHAR(40) NULL,
  ADD COLUMN attachment_storage_key VARCHAR(255) NULL,
  ADD COLUMN approval_status VARCHAR(30) NOT NULL DEFAULT 'Aprovado',
  ADD COLUMN approved_by VARCHAR(36) NULL,
  ADD COLUMN approved_at DATETIME NULL,
  ADD COLUMN canceled_by VARCHAR(36) NULL,
  ADD COLUMN canceled_at DATETIME NULL,
  ADD COLUMN cancellation_reason VARCHAR(500) NULL,
  ADD COLUMN bank_reference VARCHAR(160) NULL,
  ADD COLUMN reconciled_at DATETIME NULL;

ALTER TABLE finance_entries
  ADD KEY idx_finance_entry_exercise_status (exercise_year, status),
  ADD KEY idx_finance_entry_account (account_id),
  ADD KEY idx_finance_entry_payer (payer_associate_id),
  ADD CONSTRAINT fk_finance_entry_account FOREIGN KEY (account_id) REFERENCES finance_accounts (id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_finance_entry_category FOREIGN KEY (category_id) REFERENCES finance_categories (id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_finance_entry_payer FOREIGN KEY (payer_associate_id) REFERENCES associates (id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_finance_entry_approved_by FOREIGN KEY (approved_by) REFERENCES `user` (id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_finance_entry_canceled_by FOREIGN KEY (canceled_by) REFERENCES `user` (id) ON DELETE SET NULL;

INSERT IGNORE INTO finance_categories (name, entry_type) VALUES
  ('Anuidades', 'receita'),
  ('Novas filiações', 'receita'),
  ('Renovações', 'receita'),
  ('Patrocínios', 'receita'),
  ('Doações', 'receita'),
  ('Convênios', 'receita'),
  ('Eventos', 'receita'),
  ('Outras receitas', 'receita'),
  ('Despesas administrativas', 'despesa'),
  ('Serviços contratados', 'despesa'),
  ('Transporte', 'despesa'),
  ('Viagens', 'despesa'),
  ('Material de escritório', 'despesa'),
  ('Manutenção', 'despesa'),
  ('Tarifas bancárias', 'despesa'),
  ('Outras despesas', 'despesa');

INSERT IGNORE INTO finance_approval_rules (name, entry_type, minimum_amount, required_approvals, approver_permission)
VALUES ('Despesas acima de R$ 1.000', 'despesa', 1000, 1, 'finance.write');
