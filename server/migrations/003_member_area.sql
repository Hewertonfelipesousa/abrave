CREATE TABLE IF NOT EXISTS member_accounts (
  user_id VARCHAR(36) NOT NULL,
  associate_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_member_account_associate (associate_id),
  CONSTRAINT fk_member_account_user FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_account_associate FOREIGN KEY (associate_id) REFERENCES associates (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS member_profile_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id VARCHAR(36) NOT NULL,
  associate_id BIGINT UNSIGNED NOT NULL,
  requested_fields JSON NOT NULL,
  note VARCHAR(500) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Pendente',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_member_profile_request_associate (associate_id, status),
  CONSTRAINT fk_member_profile_request_user FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_profile_request_associate FOREIGN KEY (associate_id) REFERENCES associates (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS member_payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  associate_id BIGINT UNSIGNED NOT NULL,
  reference VARCHAR(80) NOT NULL,
  description VARCHAR(180) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  due_date DATE NULL,
  paid_at DATETIME NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Pendente',
  method VARCHAR(30) NULL,
  receipt_storage_key VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_member_payment_reference (reference),
  KEY idx_member_payment_associate (associate_id, status),
  CONSTRAINT fk_member_payment_associate FOREIGN KEY (associate_id) REFERENCES associates (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS member_notices (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  audience VARCHAR(30) NOT NULL DEFAULT 'Associados',
  published_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_member_notice_published (published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
