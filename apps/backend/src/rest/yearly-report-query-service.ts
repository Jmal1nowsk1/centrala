import type { YearlyReportQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface YearlyReportRow {
  year: string;
  answered: number;
  abandoned: number;
  other: number;
  total: number;
}

/**
 * Logika rocznego podziału statystyki raportów (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje hierarchię raportów: `GET /api/v1/reports/daily` (podział dzienny),
 * `GET /api/v1/reports/hourly` (godzinowy), `GET /api/v1/reports/monthly` (miesięczny),
 * `GET /api/v1/reports/weekly` (tygodniowy) i `GET /api/v1/reports/quarterly` (kwartalny):
 * ten endpoint zwraca podział po latach z licznikami answered/abandoned/other.
 */
export class YearlyReportQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listYearlyReports(query: YearlyReportQuery): Promise<YearlyReportRow[]> {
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
      `SELECT to_char(date_trunc('year', r.occurred_at AT TIME ZONE 'UTC'), 'YYYY') AS year, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'answered')::int AS answered, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::int AS abandoned, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'other')::int AS other, ` +
      `COUNT(*)::int AS total ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `GROUP BY year ORDER BY year`;

    const result = await this.pool.query(sql, params);
    return result.rows.map((row) => {
      const record = row as Record<string, unknown>;
      return {
        year: record.year === null || record.year === undefined ? '' : String(record.year),
        answered: record.answered === null || record.answered === undefined ? 0 : Number(record.answered),
        abandoned: record.abandoned === null || record.abandoned === undefined ? 0 : Number(record.abandoned),
        other: record.other === null || record.other === undefined ? 0 : Number(record.other),
        total: record.total === null || record.total === undefined ? 0 : Number(record.total),
      };
    });
  }
}