import type { AnswerRateQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface AnswerRateReport {
  answered: number;
  abandoned: number;
  other: number;
  total: number;
  answerRate: number;
}

/**
 * Statystyka wskaźnika odebrań (answer rate) z raportów kolejek (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje hierarchię raportów: `GET /api/v1/reports/summary` (liczby bez wskaźnika),
 * `GET /api/v1/reports/queue-ranking` (ranking per kolejka) i podziałami daily/hourly/monthly/
 * weekly/quarterly/yearly/day-of-week/business-hours: ten endpoint zwraca wskaźnik answerRate = answered / total
 * (0 gdy brak rozmów) wraz z licznikami answered/abandoned/other/total.
 */
export class AnswerRateQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async getAnswerRate(query: AnswerRateQuery): Promise<AnswerRateReport> {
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
    const answered = row?.answered === null || row?.answered === undefined ? 0 : Number(row.answered);
    const total = row?.total === null || row?.total === undefined ? 0 : Number(row.total);
    return {
      answered,
      abandoned: row?.abandoned === null || row?.abandoned === undefined ? 0 : Number(row.abandoned),
      other: row?.other === null || row?.other === undefined ? 0 : Number(row.other),
      total,
      answerRate: total > 0 ? answered / total : 0,
    };
  }
}