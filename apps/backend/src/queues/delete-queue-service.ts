/**
 * Usuwanie kolejki (Etap 1/2 — konfiguracja kolejek generowana z DB, AGENTS.md).
 *
 * Zasada nadrzędna: DELETE z `queues`/`queue_members` dotyczy TYLKO przyszłych rozmów —
 * trwających rozmów nie przerywa i nigdy nie rzuci wyjątku przez tę warstwę:
 * błąd zapisu jest gaszony i zwracany jako `ok: false` (best-effort, AGENTS.md).
 */

export interface DeleteQueueInput {
  name: string;
}

export interface DeleteQueueResult {
  ok: boolean;
  queue: string;
  reason?: 'queue_not_found' | 'delete_failed';
}

/** Minimalny kontrakt puli PG (strukturalnie zgodny z pg.Pool) — bez zależności w kodzie domenowym. */
export interface DeleteQueuePool {
  query(sql: string, params: unknown[]): Promise<{ rows: unknown[]; rowCount?: number | null }>;
}

export class DeleteQueueService {
  constructor(private readonly pool: DeleteQueuePool) {}

  async deleteQueue(input: DeleteQueueInput): Promise<DeleteQueueResult> {
    try {
      const existing = await this.pool.query('SELECT id FROM queues WHERE name = $1', [input.name]);
      const firstRow = existing.rows[0] as { id?: unknown } | undefined;
      if (firstRow?.id === undefined) {
        return { ok: false, queue: input.name, reason: 'queue_not_found' };
      }
      // FK queue_members/queue_call_reports -> queues(id): najpierw zalezne wiersze, potem kolejka.
      await this.pool.query('DELETE FROM queue_members WHERE queue_id = $1', [firstRow.id]);
      await this.pool.query('DELETE FROM queue_call_reports WHERE queue_id = $1', [firstRow.id]);
      await this.pool.query('DELETE FROM queues WHERE id = $1', [firstRow.id]);
      return { ok: true, queue: input.name };
    } catch {
      // Zgodnie z AGENTS.md: awaria zapisu NIGDY nie przerywa rozmów; zwracamy ok:false.
      return { ok: false, queue: input.name, reason: 'delete_failed' };
    }
  }
}