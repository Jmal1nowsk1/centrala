import type { MonthlyAnswerRateQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface MonthlyAnswerRatePoint {
  month: string;
  answered: number;
  total: number;
  answerRate: number;
}

/**
 * Miesięczny trend wskaźnika odebrań (answer rate) z raportów kolejek (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje `GET /api/v1/reports/monthly` (podział liczników answered/abandoned/other) oraz
 * `GET /api/v1/reports/answer-rate-trend` (dzienny szereg): ten endpoint zwraca szereg miesięczny z
 * wskaźnikiem answerRate = answered / total (0 gdy w danym miesiącu brak rozmów), rosnąco wg miesiąca.
 */
export class MonthlyAnswerRateQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listMonthlyAnswerRate(query: MonthlyAnswerRateQuery): Promise<MonthlyAnswerRatePoint[]> {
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
      `SELECT to_char(date_trunc('month', r.occurred_at AT TIME ZONE 'UTC'), 'YYYY-MM') AS month, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'answered')::int AS answered, ` +
      `COUNT(*)::int AS total, ` +
      `CASE WHEN COUNT(*) = 0 THEN 0 ` +
      `ELSE COUNT(*) FILTER (WHERE r.outcome = 'answered')::numeric / COUNT(*) END AS answer_rate ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `GROUP BY month ORDER BY month`;

    const result = await this.pool.query(sql, params);
    return result.rows.map((row) => {
      const record = row as Record<string, unknown>;
      return {
        month: String(record.month ?? ''),
        answered: record.answered === null || record.answered === undefined ? 0 : Number(record.answered),
        total: record.total === null || record.total === undefined ? 0 : Number(record.total),
        answerRate: record.answer_rate === null || record.answer_rate === undefined ? 0 : Number(record.answer_rate),
      };
    });
  }
}