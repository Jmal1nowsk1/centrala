/**
 * Tworzenie kolejki (Etap 1/2 — konfiguracja kolejek generowana z DB, AGENTS.md).
 *
 * Zasada nadrzędna: INSERT do `queues` dotyczy TYLKO przyszłych rozmów —
 * trwających rozmów nie przerywa i nigdy nie rzuci wyjątku przez tę warstwę:
 * błąd zapisu jest gaszony i zwracany jako `ok: false` (best-effort, AGENTS.md).
 */

export interface CreateQueueInput {
  name: string;
  /** Opcjonalna strategia (domyślnie 'ringall' z CHECK w DB); validacja typów tylko tu. */
  strategy?: string | undefined;
}

export interface CreateQueueResult {
  ok: boolean;
  queue: string;
  reason?: 'queue_exists' | 'insert_failed';
}

/** Minimalny kontrakt puli PG (strukturalnie zgodny z pg.Pool) — bez zależności w kodzie domenowym. */
export interface CreateQueuePool {
  query(sql: string, params: unknown[]): Promise<{ rows: unknown[]; rowCount?: number | null }>;
}

export class CreateQueueService {
  constructor(private readonly pool: CreateQueuePool) {}

  async createQueue(input: CreateQueueInput): Promise<CreateQueueResult> {
    try {
      const existing = await this.pool.query('SELECT id FROM queues WHERE name = $1', [input.name]);
      if (existing.rows.length > 0) {
        return { ok: false, queue: input.name, reason: 'queue_exists' };
      }
      await this.pool.query('INSERT INTO queues (name, strategy) VALUES ($1, $2)', [
        input.name,
        input.strategy ?? 'ringall',
      ]);
      return { ok: true, queue: input.name };
    } catch {
      // Zgodnie z AGENTS.md: awaria zapisu NIGDY nie przerywa rozmów; zwracamy ok:false.
      return { ok: false, queue: input.name, reason: 'insert_failed' };
    }
  }
}