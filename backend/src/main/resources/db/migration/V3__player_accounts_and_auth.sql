CREATE TABLE player_account (
  id UUID PRIMARY KEY,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  display_name VARCHAR(40) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX uq_player_account_email_ci ON player_account (LOWER(email));
CREATE INDEX idx_player_account_created_at ON player_account (created_at DESC);

ALTER TABLE career_save
  ADD CONSTRAINT fk_career_save_owner_player
  FOREIGN KEY (owner_player_id) REFERENCES player_account(id) ON DELETE CASCADE;
