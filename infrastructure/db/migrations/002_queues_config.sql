-- Etap 2: konfiguracja kolejek generowana z DB (AGENTS.md: konfiguracja z config_version, nigdy ręcznie w kontenerze).
-- REST /api/v1/queues czyta tę tabelę; agent workers (Etap 4) raportuje metryki.

CREATE TABLE IF NOT EXISTS queues (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  strategy    TEXT NOT NULL DEFAULT 'ringall',
  timeout     INTEGER NOT NULL DEFAULT 15 CHECK (timeout >= 0),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS queue_members (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  queue_id    BIGINT NOT NULL REFERENCES queues(id),
  endpoint    TEXT NOT NULL,
  paused      BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_queue_members_queue ON queue_members (queue_id);
