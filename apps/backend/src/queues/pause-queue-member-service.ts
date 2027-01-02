/**
 * Wstrzymanie/wznowienie pojedynczego członka kolejki (Etap 1/2 — konfiguracja kolejek generowana z DB, AGENTS.md).
 *
 * Zasada nadrzędna: UPDATE `queue_members.paused` dotyczy TYLKO przyszłych rozmów —
 * trwających rozmów nie przerywa i nigdy nie rzuci wyjątku przez tę warstwę:
 * błąd zapisu jest gaszony i zwracany jako `ok: false` (best-effort, AGENTS.md).
 */

export interface PauseQueueMemberInput {
  queue: string;
  endpoint: string;
  paused: boolean;
}

export interface PauseQueueMemberResult {
  ok: boolean;
  queue: string;
  endpoint: string;
  paused: boolean;
  reason?: 'queue_not_found' | 'member_not_found' | 'update_failed';
}

/** Minimalny kontrakt puli PG (strukturalnie zgodny z pg.Pool) — bez zależności w kodzie domenowym. */
export interface PauseQueueMemberPool {
  query(sql: string, params: unknown[]): Promise<{ rows: unknown[]; rowCount?: number | null }>;
}

export class PauseQueueMemberService {
  constructor(private readonly pool: PauseQueueMemberPool) {}

  async setMemberPaused(input: PauseQueueMemberInput): Promise<PauseQueueMemberResult> {
    try {
      const queueRows = await this.pool.query('SELECT id FROM queues WHERE name = $1', [input.queue]);
      const firstRow = queueRows.rows[0] as { id?: unknown } | undefined;
      const queueId = firstRow?.id;
      if (queueId === undefined) {
        return { ok: false, queue: input.queue, endpoint: input.endpoint, paused: input.paused, reason: 'queue_not_found' };
      }
      const result = await this.pool.query('UPDATE queue_members SET paused = $3 WHERE queue_id = $1 AND endpoint = $2', [
        queueId,
        input.endpoint,
        input.paused,
      ]);
      const updated = typeof result.rowCount === 'number' ? result.rowCount : 0;
      if (updated === 0) {
        return { ok: false, queue: input.queue, endpoint: input.endpoint, paused: input.paused, reason: 'member_not_found' };
      }
      return { ok: true, queue: input.queue, endpoint: input.endpoint, paused: input.paused };
    } catch {
      // Zgodnie z AGENTS.md: awaria zapisu NIGDY nie przerywa rozmów; zwracamy ok:false.
      return { ok: false, queue: input.queue, endpoint: input.endpoint, paused: input.paused, reason: 'update_failed' };
    }
  }
}