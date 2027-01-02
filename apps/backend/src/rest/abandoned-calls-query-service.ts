import type { AbandonedCallsQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

/**
 * Logika szczegółowych porzuconych rozmów (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje GET /api/v1/reports/queues (agregacja per kolejka); ten endpoint zwraca szczegóły per wywołanie.
 */
export class AbandonedCallsQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listAbandonedCalls(query: AbandonedCallsQuery): Promise<unknown[]> {
    const conditions: string[] = ['r.outcome = $1'];
    const params: unknown[] = ['abandoned'];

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

    const where = `WHERE ${conditions.join(' AND ')}`;
    const sql =
      `SELECT q.id AS queue_id, q.name AS queue_name, r.id, r.occurred_at ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `ORDER BY r.occurred_at DESC`;

    const result = await this.pool.query(sql, params);
    return result.rows;
  }
}