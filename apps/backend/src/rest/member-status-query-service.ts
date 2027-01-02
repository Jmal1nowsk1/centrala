import type { MemberStatusQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

/**
 * Logika zapytań o stan członków kolejki (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_members — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 */
export class MemberStatusQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listMemberStatus(query: MemberStatusQuery): Promise<unknown[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.queue !== undefined) {
      params.push(query.queue);
      conditions.push(`q.name = $${params.length}`);
    }
    if (query.endpoint !== undefined) {
      params.push(query.endpoint);
      conditions.push(`m.endpoint = $${params.length}`);
    }
    if (query.paused !== undefined) {
      params.push(query.paused);
      conditions.push(`m.paused = $${params.length}::boolean`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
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