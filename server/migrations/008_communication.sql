ALTER TABLE admin_content_items ADD COLUMN category VARCHAR(80) NULL;
ALTER TABLE admin_content_items ADD COLUMN image_url VARCHAR(500) NULL;
ALTER TABLE admin_content_items ADD COLUMN video_url VARCHAR(500) NULL;
ALTER TABLE admin_content_items ADD COLUMN location VARCHAR(220) NULL;
ALTER TABLE admin_content_items ADD COLUMN event_status VARCHAR(30) NULL;
ALTER TABLE admin_content_items ADD COLUMN registration_url VARCHAR(500) NULL;
ALTER TABLE admin_content_items ADD COLUMN regulation_url VARCHAR(500) NULL;
ALTER TABLE admin_content_items ADD COLUMN audience VARCHAR(80) NOT NULL DEFAULT 'Todos';
ALTER TABLE admin_content_items ADD COLUMN scheduled_at DATETIME NULL;

CREATE TABLE IF NOT EXISTS member_notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id VARCHAR(36) NULL,
  associate_id BIGINT UNSIGNED NULL,
  notification_type VARCHAR(50) NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  action_url VARCHAR(300) NULL,
  dedupe_key VARCHAR(180) NULL,
  read_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_member_notification_dedupe (dedupe_key),
  KEY idx_member_notification_associate (associate_id, created_at),
  KEY idx_member_notification_user (user_id, created_at),
  CONSTRAINT fk_member_notification_user FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_notification_associate FOREIGN KEY (associate_id) REFERENCES associates (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
