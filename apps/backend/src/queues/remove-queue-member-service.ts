/**
 * Usuwanie członka z kolejki (Etap 1/2 — konfiguracja kolejek generowana z DB, AGENTS.md).
 *
 * Zasada nadrzędna: DELETE z `queue_members` dotyczy TYLKO przyszłych rozmów —
 * trwających rozmów nie przerywa i nigdy nie rzuci wyjątku przez tę warstwę:
 * błąd zapisu jest gaszony i zwracany jako `ok: false` (best-effort, AGENTS.md).
 */

export interface RemoveQueueMemberInput {
  queue: string;
  endpoint: string;
}

export interface RemoveQueueMemberResult {
  ok: boolean;
  queue: string;
  endpoint: string;
  reason?: 'queue_not_found' | 'member_not_found' | 'delete_failed';
}

/** Minimalny kontrakt puli PG (strukturalnie zgodny z pg.Pool) — bez zależności w kodzie domenowym. */
export interface RemoveQueueMemberPool {
  query(sql: string, params: unknown[]): Promise<{ rows: unknown[]; rowCount?: number | null }>;
}

export class RemoveQueueMemberService {
  constructor(private readonly pool: RemoveQueueMemberPool) {}

  async removeMember(input: RemoveQueueMemberInput): Promise<RemoveQueueMemberResult> {
    try {
      const queueRows = await this.pool.query('SELECT id FROM queues WHERE name = $1', [input.queue]);
      const firstRow = queueRows.rows[0] as { id?: unknown } | undefined;
      const queueId = firstRow?.id;
      if (queueId === undefined) {
        return { ok: false, queue: input.queue, endpoint: input.endpoint, reason: 'queue_not_found' };
      }
      const result = await this.pool.query('DELETE FROM queue_members WHERE queue_id = $1 AND endpoint = $2', [
        queueId,
        input.endpoint,
      ]);
      const removed = typeof result.rowCount === 'number' ? result.rowCount : 0;
      if (removed === 0) {
        return { ok: false, queue: input.queue, endpoint: input.endpoint, reason: 'member_not_found' };
      }
      return { ok: true, queue: input.queue, endpoint: input.endpoint };
    } catch {
      // Zgodnie z AGENTS.md: awaria zapisu NIGDY nie przerywa rozmów; zwracamy ok:false.
      return { ok: false, queue: input.queue, endpoint: input.endpoint, reason: 'delete_failed' };
    }
  }
}