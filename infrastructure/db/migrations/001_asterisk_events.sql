-- Etap 2: tablica zdarzeń AMI z unikalnym kluczem idempotencji (event, unique_id).
-- Zdarzenia AMI są edge-triggered; duplikaty ignorowane przez ON CONFLICT DO NOTHING.

CREATE TABLE IF NOT EXISTS asterisk_events (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event       TEXT NOT NULL,
  unique_id   TEXT,
  headers     JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Idempotencja (AGENTS.md): unikalny klucz (event, COALESCE(unique_id, '')).
-- Wyrażenie w kluczu wymaga osobnego unikalnego indeksu (inline UNIQUE nie akceptuje wyrażeń).
CREATE UNIQUE INDEX IF NOT EXISTS asterisk_events_uniq
  ON asterisk_events (event, COALESCE(unique_id, ''));

CREATE INDEX IF NOT EXISTS idx_asterisk_events_received_at ON asterisk_events (received_at);
CREATE INDEX IF NOT EXISTS idx_asterisk_events_event ON asterisk_events (event);