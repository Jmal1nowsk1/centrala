import type { ListQueuesQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface QueueRow {
  id: number;
  name: string;
  strategy: string;
  timeout: number;
  member_count: number;
  created_at: Date;
}

/**
 * Logika zapytań o kolejki (NIE HTTP — kontroler tylko transportuje).
 * Źródło: tabele queues/queue_members (migracja 002) — konfiguracja generowana z DB.
 */
export class QueuesQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listQueues(query: ListQueuesQuery): Promise<unknown[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.name !== undefined) {
      params.push(`%${query.name}%`);
      conditions.push(`q.name ILIKE $${params.length}`);
    }
    if (query.strategy !== undefined) {
      params.push(query.strategy);
      conditions.push(`q.strategy = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql =
      `SELECT q.id, q.name, q.strategy, q.timeout, ` +
      `(SELECT COUNT(*)::int FROM queue_members m WHERE m.queue_id = q.id) AS member_count, ` +
      `q.created_at FROM queues q ${where} ORDER BY q.name`;

    const result = await this.pool.query(sql, params);
    return result.rows;
  }
}
