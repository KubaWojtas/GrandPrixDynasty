CREATE TABLE driver_identity (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE
);

CREATE TABLE driver_version (
  id BIGSERIAL PRIMARY KEY,
  driver_id BIGINT NOT NULL REFERENCES driver_identity(id) ON DELETE CASCADE,
  season INTEGER NOT NULL CHECK (season BETWEEN 1950 AND 2100),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 100),
  constructor_name VARCHAR(120) NOT NULL,
  label VARCHAR(120) NOT NULL DEFAULT 'Standard season version',
  CONSTRAINT uq_driver_version UNIQUE(driver_id, season, label)
);
CREATE INDEX idx_driver_version_driver_id ON driver_version(driver_id);
CREATE INDEX idx_driver_version_season ON driver_version(season);

CREATE TABLE constructor_season (
  id BIGSERIAL PRIMARY KEY,
  constructor_name VARCHAR(120) NOT NULL,
  season INTEGER NOT NULL CHECK (season BETWEEN 1950 AND 2100),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 100),
  reliability INTEGER NOT NULL CHECK (reliability BETWEEN 1 AND 100),
  color VARCHAR(16) NOT NULL DEFAULT '#ff3b45',
  engine_supplier VARCHAR(120),
  team_principal VARCHAR(120),
  CONSTRAINT uq_constructor_season UNIQUE(constructor_name, season)
);

CREATE TABLE team_principal_version (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  season INTEGER NOT NULL CHECK (season BETWEEN 1950 AND 2100),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 100),
  constructor_name VARCHAR(120)
);
CREATE TABLE engine_supplier_version (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  season INTEGER NOT NULL CHECK (season BETWEEN 1950 AND 2100),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 100),
  constructor_name VARCHAR(120)
);

-- Initial editable sample data. Ratings are game-balancing examples, not official statistics.
INSERT INTO driver_identity(name) VALUES ('Lewis Hamilton'),('Michael Schumacher'),('Fernando Alonso'),('Sebastian Vettel') ON CONFLICT (name) DO NOTHING;
INSERT INTO driver_version(driver_id,season,rating,constructor_name,label)
SELECT d.id, v.season, v.rating, v.constructor_name, v.label FROM (VALUES
('Lewis Hamilton',2008,94,'McLaren','2008 season'),
('Lewis Hamilton',2020,99,'Mercedes','Prime season'),
('Lewis Hamilton',2012,97,'Mercedes','Custom crossover rating · 97'),
('Michael Schumacher',2004,98,'Ferrari','Prime season'),
('Fernando Alonso',2006,96,'Renault','Championship season'),
('Sebastian Vettel',2013,97,'Red Bull Racing','Prime season')
) AS v(driver_name,season,rating,constructor_name,label) JOIN driver_identity d ON d.name=v.driver_name;

INSERT INTO constructor_season(constructor_name,season,rating,reliability,color,engine_supplier,team_principal) VALUES
('Mercedes',2012,82,84,'#00a19b','Mercedes','Ross Brawn'),
('Mercedes',2026,90,91,'#27f4d2','Mercedes','Toto Wolff'),
('McLaren',2008,94,88,'#ff8700','Mercedes','Ron Dennis'),
('Ferrari',2004,98,94,'#e8002d','Ferrari','Jean Todt'),
('Red Bull Racing',2013,98,90,'#3671c6','Renault','Christian Horner');

INSERT INTO team_principal_version(name,season,rating,constructor_name) VALUES
('Ross Brawn',2012,94,'Mercedes'),('Jean Todt',2004,97,'Ferrari'),('Ron Dennis',2008,92,'McLaren'),('Toto Wolff',2026,94,'Mercedes');
INSERT INTO engine_supplier_version(name,season,rating,constructor_name) VALUES
('Mercedes V8',2012,86,'Mercedes'),('Mercedes PU',2026,92,'Mercedes'),('Ferrari V10',2004,96,'Ferrari'),('Renault V8',2013,93,'Red Bull Racing');
