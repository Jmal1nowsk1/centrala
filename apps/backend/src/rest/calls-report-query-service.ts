import type { CallsQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

/**
 * Logika szczegółowej listy wszystkich rozmów (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje GET /api/v1/reports/queues (agregacja per kolejka) oraz listy per wynik
 * (abandoned-calls / answered-calls / other-calls): ten endpoint zwraca wszystkie wyniki łącznie, per wywołanie.
 */
export class CallsReportQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listCalls(query: CallsQuery): Promise<unknown[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.queue !== undefined) {
      params.push(`%${query.queue}%`);
      conditions.push(`q.name ILIKE $${params.length}`);
    }
    if (query.from !== undefined) {
      params.push(query.from);
      conditions.push(`r.occurred_at >= $${params.length}::timestamptz`);
    }
    if (query.to !== undefined) {
      params.push(query.to);
      conditions.push(`r.occurred_at <= $${params.length}::timestamptz`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql =
      `SELECT q.id AS queue_id, q.name AS queue_name, r.id, r.outcome, r.occurred_at ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `ORDER BY r.occurred_at DESC`;

    const result = await this.pool.query(sql, params);
    return result.rows;
  }
}