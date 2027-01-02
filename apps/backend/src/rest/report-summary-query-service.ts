import type { ReportSummaryQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface ReportSummary {
  answered: number;
  abandoned: number;
  other: number;
  total: number;
}

/**
 * Logika zbiorczej statystyki raportów (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje GET /api/v1/reports/queues (agregacja per kolejka): ten endpoint zwraca jedną
 * zbiorczą liczbę per wynik (answered/abandoned/other) dla wszystkich (lub jednej) kolejek.
 */
export class ReportSummaryQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async getSummary(query: ReportSummaryQuery): Promise<ReportSummary> {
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
      `SELECT ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'answered')::int AS answered, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::int AS abandoned, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'other')::int AS other, ` +
      `COUNT(*)::int AS total ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where}`;

    const result = await this.pool.query(sql, params);
    const row = result.rows[0] as Record<string, unknown> | undefined;
    return {
      answered: row?.answered === undefined || row?.answered === null ? 0 : Number(row.answered),
      abandoned: row?.abandoned === undefined || row?.abandoned === null ? 0 : Number(row.abandoned),
      other: row?.other === undefined || row?.other === null ? 0 : Number(row.other),
      total: row?.total === undefined || row?.total === null ? 0 : Number(row.total),
    };
  }
}