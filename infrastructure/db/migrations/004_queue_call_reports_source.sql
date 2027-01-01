-- Etap 4: kolumna źródła raportu — idempotencja przez unikalny klucz (event, COALESCE(unique_id, '')).
-- Zdarzenia AMI są edge-triggered, więc ten sam wynik raportowy może przyjść dwukrotnie;
-- unikalny indeks (queue_id, source_unique_id) + INSERT ... ON CONFLICT DO NOTHING
-- gwarantuje, że każde połączenie ma dokładnie jeden wiersz raportu.
-- Wiersze istniejące (source_unique_id NULL) pozostają nietknięte (NULL w Postgresie jest unikalny).

ALTER TABLE queue_call_reports
  ADD COLUMN IF NOT EXISTS source_unique_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS queue_call_reports_uniq
  ON queue_call_reports (queue_id, source_unique_id);