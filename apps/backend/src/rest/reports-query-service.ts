import type { ReportsQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

/**
 * Logika raportów kolejek (NIE HTTP — kontroler tylko transportuje).
 *
 * Źródło: tabele queue_call_reports (migracja 003) — wiersze pisze worker (Etap 4)
 * po każdej próbie rozmowy w kolejce. Endpoint agrega per kolejka.
 */
export class ReportsQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listQueueReports(query: ReportsQuery): Promise<unknown[]> {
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
    if (query.outcome !== undefined) {
      params.push(query.outcome);
      conditions.push(`r.outcome = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql =
      `SELECT q.id AS "queueId", q.name AS "queueName", ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'answered')::int AS answered, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::int AS abandoned, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'other')::int AS other, ` +
      `COUNT(*)::int AS total ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `GROUP BY q.id, q.name ORDER BY q.name`;

    const result = await this.pool.query(sql, params);
    return result.rows;
  }
}