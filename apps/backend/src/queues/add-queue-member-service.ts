/**
 * Dodawanie członka do kolejki (Etap 1/2 — konfiguracja kolejek generowana z DB, AGENTS.md).
 *
 * Zasada nadrzędna: insert do `queue_members` Dotyczy TYLKO przyszłych rozmów —
 * trwających rozmów nie przerywa i nigdy nie rzuci wyjątku przez tę warstwę:
 * błąd zapisu jest gaszony i zwracany jako `ok: false` (best-effort, AGENTS.md).
 */

export interface AddQueueMemberInput {
  queue: string;
  endpoint: string;
  paused?: boolean | undefined;
}

export interface AddQueueMemberResult {
  ok: boolean;
  queue: string;
  endpoint: string;
  reason?: 'queue_not_found' | 'insert_failed';
}

/** Minimalny kontrakt puli PG (strukturalnie zgodny z pg.Pool) — bez zależności w kodzie domenowym. */
export interface AddQueueMemberPool {
  query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }>;
}

export class AddQueueMemberService {
  constructor(private readonly pool: AddQueueMemberPool) {}

  async addMember(input: AddQueueMemberInput): Promise<AddQueueMemberResult> {
    try {
      const queueRows = await this.pool.query('SELECT id FROM queues WHERE name = $1', [input.queue]);
      const firstRow = queueRows.rows[0] as { id?: unknown } | undefined;
      const queueId = firstRow?.id;
      if (queueId === undefined) {
        return { ok: false, queue: input.queue, endpoint: input.endpoint, reason: 'queue_not_found' };
      }
      await this.pool.query('INSERT INTO queue_members (queue_id, endpoint, paused) VALUES ($1, $2, $3)', [
        queueId,
        input.endpoint,
        input.paused ?? false,
      ]);
      return { ok: true, queue: input.queue, endpoint: input.endpoint };
    } catch {
      // Zgodnie z AGENTS.md: awaria zapisu NIGDY nie przerywa rozmów; zwracamy ok:false.
      return { ok: false, queue: input.queue, endpoint: input.endpoint, reason: 'insert_failed' };
    }
  }
}