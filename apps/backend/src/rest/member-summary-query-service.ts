import type { MemberSummaryQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

/**
 * Logika agregacji stanu członków kolejki (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_members — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 */
export class MemberSummaryQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listMemberSummary(query: MemberSummaryQuery): Promise<unknown[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.queue !== undefined) {
      params.push(query.queue);
      conditions.push(`q.name = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql =
      `SELECT q.name AS queue_name, ` +
      `COUNT(*)::int AS total_members, ` +
      `COUNT(*) FILTER (WHERE m.paused)::int AS paused_members, ` +
      `COUNT(*) FILTER (WHERE NOT COALESCE(m.paused, false))::int AS active_members ` +
      `FROM queue_members m JOIN queues q ON q.id = m.queue_id ${where} ` +
      `GROUP BY q.name ORDER BY q.name`;

    const result = await this.pool.query(sql, params);
    return result.rows.map((row): { queue_name: string | null; total_members: number; paused_members: number; active_members: number } => {
      const record = row as Record<string, unknown>;
      return {
        queue_name: typeof record.queue_name === 'string' ? record.queue_name : null,
        total_members: typeof record.total_members === 'number' ? record.total_members : 0,
        paused_members: typeof record.paused_members === 'number' ? record.paused_members : 0,
        active_members: typeof record.active_members === 'number' ? record.active_members : 0,
      };
    });
  }
}