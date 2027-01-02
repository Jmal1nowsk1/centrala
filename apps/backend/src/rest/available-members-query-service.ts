import type { AvailableMembersQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

/**
 * Logika zapytań o dostępnych (niepauzowanych) członkach kolejki (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_members — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 */
export class AvailableMembersQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listAvailableMembers(query: AvailableMembersQuery): Promise<unknown[]> {
    const conditions: string[] = ['NOT COALESCE(m.paused, false)'];
    const params: unknown[] = [];

    if (query.queue !== undefined) {
      params.push(query.queue);
      conditions.push(`q.name = $${params.length}`);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const sql =
      `SELECT q.name AS queue_name, m.endpoint, m.paused ` +
      `FROM queue_members m JOIN queues q ON q.id = m.queue_id ${where} ` +
      `ORDER BY q.name, m.id`;

    const result = await this.pool.query(sql, params);
    return result.rows.map((row): { queue_name: string | null; endpoint: string | null; paused: boolean } => {
      const record = row as Record<string, unknown>;
      return {
        queue_name: typeof record.queue_name === 'string' ? record.queue_name : null,
        endpoint: typeof record.endpoint === 'string' ? record.endpoint : null,
        paused: record.paused === true,
      };
    });
  }
}