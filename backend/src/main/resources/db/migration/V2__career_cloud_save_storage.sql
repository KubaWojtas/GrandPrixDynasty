CREATE TABLE career_save (
  id UUID PRIMARY KEY,
  owner_player_id UUID NOT NULL,
  save_name VARCHAR(80) NOT NULL,
  save_format_version INTEGER NOT NULL CHECK (save_format_version >= 1),
  career_season_year INTEGER CHECK (career_season_year BETWEEN 1950 AND 2200),
  current_round INTEGER CHECK (current_round BETWEEN 0 AND 100),
  revision BIGINT NOT NULL DEFAULT 1 CHECK (revision >= 1),
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT ck_career_save_payload_object CHECK (jsonb_typeof(payload) = 'object'),
  CONSTRAINT uq_career_save_owner_name UNIQUE (owner_player_id, save_name)
);

CREATE INDEX idx_career_save_owner_updated
  ON career_save (owner_player_id, updated_at DESC);

CREATE INDEX idx_career_save_owner_id
  ON career_save (owner_player_id, id);
