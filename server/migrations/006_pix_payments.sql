CREATE TABLE IF NOT EXISTS pix_provider_config (
  id TINYINT UNSIGNED NOT NULL,
  provider VARCHAR(50) NOT NULL DEFAULT 'simulator',
  mode VARCHAR(20) NOT NULL DEFAULT 'test',
  receiver_name VARCHAR(180) NULL,
  receiver_key_hint VARCHAR(180) NULL,
  membership_amount DECIMAL(12,2) NOT NULL DEFAULT 180.00,
  annual_amount DECIMAL(12,2) NOT NULL DEFAULT 180.00,
  due_days SMALLINT UNSIGNED NOT NULL DEFAULT 7,
  credentials_configured BOOLEAN NOT NULL DEFAULT FALSE,
  production_authorized BOOLEAN NOT NULL DEFAULT FALSE,
  credential_reference VARCHAR(180) NULL,
  updated_by VARCHAR(36) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_pix_config_user FOREIGN KEY (updated_by) REFERENCES `user` (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO pix_provider_config
  (id, provider, mode, receiver_name, receiver_key_hint, membership_amount, annual_amount, due_days, credentials_configured, production_authorized)
VALUES
  (1, 'simulator', 'test', 'ABRAVE — ambiente de testes', 'não configurada', 180.00, 180.00, 7, FALSE, FALSE);

CREATE TABLE IF NOT EXISTS pix_charges (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  associate_id BIGINT UNSIGNED NULL,
  application_id BIGINT UNSIGNED NULL,
  member_payment_id BIGINT UNSIGNED NULL,
  kind VARCHAR(30) NOT NULL DEFAULT 'anuidade',
  reference VARCHAR(100) NOT NULL,
  txid VARCHAR(100) NOT NULL,
  provider VARCHAR(50) NOT NULL,
  mode VARCHAR(20) NOT NULL DEFAULT 'test',
  external_id VARCHAR(160) NULL,
  amount DECIMAL(12,2) NOT NULL,
  due_date DATE NOT NULL,
  pix_payload TEXT NOT NULL,
  qr_code_data_url LONGTEXT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Pendente',
  error_code VARCHAR(80) NULL,
  error_message VARCHAR(500) NULL,
  paid_at DATETIME NULL,
  reconciled_by VARCHAR(36) NULL,
  reconciled_at DATETIME NULL,
  reconciliation_note VARCHAR(500) NULL,
  created_by VARCHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pix_charge_reference (reference),
  UNIQUE KEY uq_pix_charge_txid (txid),
  KEY idx_pix_charge_associate_status (associate_id, status),
  KEY idx_pix_charge_application (application_id, status),
  KEY idx_pix_charge_due (due_date, status),
  CONSTRAINT fk_pix_charge_associate FOREIGN KEY (associate_id) REFERENCES associates (id) ON DELETE SET NULL,
  CONSTRAINT fk_pix_charge_application FOREIGN KEY (application_id) REFERENCES association_applications (id) ON DELETE SET NULL,
  CONSTRAINT fk_pix_charge_created_by FOREIGN KEY (created_by) REFERENCES `user` (id) ON DELETE SET NULL,
  CONSTRAINT fk_pix_charge_reconciled_by FOREIGN KEY (reconciled_by) REFERENCES `user` (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pix_transactions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  charge_id BIGINT UNSIGNED NOT NULL,
  provider_transaction_id VARCHAR(160) NULL,
  end_to_end_id VARCHAR(160) NULL,
  amount DECIMAL(12,2) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Confirmado',
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  raw_event_hash CHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pix_transaction_charge (charge_id),
  UNIQUE KEY uq_pix_transaction_provider_id (provider_transaction_id),
  UNIQUE KEY uq_pix_transaction_e2e (end_to_end_id),
  CONSTRAINT fk_pix_transaction_charge FOREIGN KEY (charge_id) REFERENCES pix_charges (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pix_webhook_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  provider VARCHAR(50) NOT NULL,
  event_key VARCHAR(180) NOT NULL,
  event_type VARCHAR(60) NULL,
  charge_txid VARCHAR(100) NULL,
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSON NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Recebido',
  error_message VARCHAR(500) NULL,
  processed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pix_webhook_provider_event (provider, event_key),
  KEY idx_pix_webhook_charge (charge_txid),
  KEY idx_pix_webhook_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pix_receipts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  charge_id BIGINT UNSIGNED NOT NULL,
  receipt_number VARCHAR(100) NOT NULL,
  snapshot JSON NOT NULL,
  issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pix_receipt_charge (charge_id),
  UNIQUE KEY uq_pix_receipt_number (receipt_number),
  CONSTRAINT fk_pix_receipt_charge FOREIGN KEY (charge_id) REFERENCES pix_charges (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pix_charge_failures (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  charge_id BIGINT UNSIGNED NULL,
  stage VARCHAR(50) NOT NULL,
  error_code VARCHAR(80) NULL,
  message VARCHAR(500) NOT NULL,
  provider_status SMALLINT UNSIGNED NULL,
  retryable BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pix_failure_charge (charge_id, created_at),
  CONSTRAINT fk_pix_failure_charge FOREIGN KEY (charge_id) REFERENCES pix_charges (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pix_refunds (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  charge_id BIGINT UNSIGNED NOT NULL,
  transaction_id BIGINT UNSIGNED NULL,
  amount DECIMAL(12,2) NOT NULL,
  refund_type VARCHAR(20) NOT NULL DEFAULT 'devolucao',
  status VARCHAR(30) NOT NULL DEFAULT 'Solicitado',
  reason VARCHAR(500) NOT NULL,
  provider_reference VARCHAR(160) NULL,
  requested_by VARCHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pix_refund_charge (charge_id),
  CONSTRAINT fk_pix_refund_charge FOREIGN KEY (charge_id) REFERENCES pix_charges (id) ON DELETE RESTRICT,
  CONSTRAINT fk_pix_refund_transaction FOREIGN KEY (transaction_id) REFERENCES pix_transactions (id) ON DELETE SET NULL,
  CONSTRAINT fk_pix_refund_user FOREIGN KEY (requested_by) REFERENCES `user` (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pix_conferences (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  charge_id BIGINT UNSIGNED NOT NULL,
  note VARCHAR(500) NULL,
  statement_reference VARCHAR(160) NULL,
  confirmed_amount DECIMAL(12,2) NOT NULL,
  confirmed_by VARCHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pix_conference_charge (charge_id),
  CONSTRAINT fk_pix_conference_charge FOREIGN KEY (charge_id) REFERENCES pix_charges (id) ON DELETE RESTRICT,
  CONSTRAINT fk_pix_conference_user FOREIGN KEY (confirmed_by) REFERENCES `user` (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE member_payments ADD COLUMN pix_charge_id BIGINT UNSIGNED NULL;
ALTER TABLE member_payments ADD UNIQUE KEY uq_member_payment_pix_charge (pix_charge_id);
ALTER TABLE member_payments ADD CONSTRAINT fk_member_payment_pix_charge FOREIGN KEY (pix_charge_id) REFERENCES pix_charges (id) ON DELETE SET NULL;

ALTER TABLE pix_charges
  ADD KEY idx_pix_charge_member_payment (member_payment_id);

ALTER TABLE finance_entries ADD COLUMN pix_charge_id BIGINT UNSIGNED NULL;
ALTER TABLE finance_entries ADD COLUMN pix_transaction_id BIGINT UNSIGNED NULL;
ALTER TABLE finance_entries ADD COLUMN pix_refund_id BIGINT UNSIGNED NULL;
ALTER TABLE finance_entries ADD UNIQUE KEY uq_finance_entry_pix_charge (pix_charge_id);
ALTER TABLE finance_entries ADD UNIQUE KEY uq_finance_entry_pix_transaction (pix_transaction_id);
ALTER TABLE finance_entries ADD UNIQUE KEY uq_finance_entry_pix_refund (pix_refund_id);
ALTER TABLE finance_entries ADD CONSTRAINT fk_finance_entry_pix_charge FOREIGN KEY (pix_charge_id) REFERENCES pix_charges (id) ON DELETE SET NULL;
ALTER TABLE finance_entries ADD CONSTRAINT fk_finance_entry_pix_transaction FOREIGN KEY (pix_transaction_id) REFERENCES pix_transactions (id) ON DELETE SET NULL;
ALTER TABLE finance_entries ADD CONSTRAINT fk_finance_entry_pix_refund FOREIGN KEY (pix_refund_id) REFERENCES pix_refunds (id) ON DELETE SET NULL;
