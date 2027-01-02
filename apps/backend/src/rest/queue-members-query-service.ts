import type { QueueMembersQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

/**
 * Logika zapytań o członków kolejki (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_members — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 */
export class QueueMembersQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listMembers(query: QueueMembersQuery): Promise<unknown[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.queue !== undefined) {
      params.push(query.queue);
      conditions.push(`q.name = $${params.length}`);
    }

    params.push(query.limit);
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(query.offset);
    const sql =
      `SELECT q.name AS queue_name, m.endpoint, m.paused, m.created_at ` +
      `FROM queue_members m JOIN queues q ON q.id = m.queue_id ${where} ` +
      `ORDER BY q.name, m.id LIMIT $${params.length} OFFSET $${params.length + 1}`;

    const result = await this.pool.query(sql, params);
    return result.rows;
  }
}