import type { HourlyReportQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface HourlyReportRow {
  hour: number;
  answered: number;
  abandoned: number;
  other: number;
  total: number;
}

/**
 * Logika godzinnego podziału statystyki raportów (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje GET /api/v1/reports/daily (szereg dzienny): ten endpoint zwraca podział po godzinach
 * (0–23, UTC) z licznikami answered/abandoned/other.
 */
export class HourlyReportQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listHourlyReports(query: HourlyReportQuery): Promise<HourlyReportRow[]> {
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
      `SELECT EXTRACT(HOUR FROM r.occurred_at AT TIME ZONE 'UTC')::int AS hour, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'answered')::int AS answered, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::int AS abandoned, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'other')::int AS other, ` +
      `COUNT(*)::int AS total ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `GROUP BY hour ORDER BY hour`;

    const result = await this.pool.query(sql, params);
    return result.rows.map((row) => {
      const record = row as Record<string, unknown>;
      return {
        hour: record.hour === null || record.hour === undefined ? 0 : Number(record.hour),
        answered: record.answered === null || record.answered === undefined ? 0 : Number(record.answered),
        abandoned: record.abandoned === null || record.abandoned === undefined ? 0 : Number(record.abandoned),
        other: record.other === null || record.other === undefined ? 0 : Number(record.other),
        total: record.total === null || record.total === undefined ? 0 : Number(record.total),
      };
    });
  }
}