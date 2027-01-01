-- Etap 2: raporty kolejek — wiersz per połączenie w kolejce.
-- Źródło danych: worker (Etap 4) zapisuje wynik każdej próby rozmowy w kolejce.
-- REST GET /api/v1/reports/queues agreguje te wiersze per kolejka.

CREATE TABLE IF NOT EXISTS queue_call_reports (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  queue_id    BIGINT NOT NULL REFERENCES queues(id),
  outcome     TEXT NOT NULL CHECK (outcome IN ('answered', 'abandoned', 'other')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_queue_call_reports_queue ON queue_call_reports (queue_id);
CREATE INDEX IF NOT EXISTS idx_queue_call_reports_occurred ON queue_call_reports (occurred_at);