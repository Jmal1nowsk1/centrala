import type { AnswerRateAlertsQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface AnswerRateAlertRow {
  queueName: string;
  answered: number;
  total: number;
  answerRate: number;
}

/**
 * Alerty progowe wskaźnika odebrań (answer rate) z raportów kolejek (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje hierarchię raportów: `GET /api/v1/reports/answer-rate` (globalny wskaźnik),
 * `GET /api/v1/reports/abandon-rate`, `GET /api/v1/reports/queue-ranking` i podziałami daily/hourly/monthly/
 * weekly/quarterly/yearly/day-of-week/business-hours: ten endpoint zwraca listę kolejek, których
 * wskaźnik odebrań jest poniżej progu `threshold` (gdy podany), rosnąco wg wskaźnika, przy remisie
 * po nazwie kolejki. Bez `threshold` zwraca wszystkie kolejki (pusta lista = brak danych).
 */
export class AnswerRateAlertsQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listAnswerRateAlerts(query: AnswerRateAlertsQuery): Promise<AnswerRateAlertRow[]> {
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

    const answerRateExpr =
      `CASE WHEN COUNT(*) = 0 THEN 0 ELSE COUNT(*) FILTER (WHERE r.outcome = 'answered')::numeric / COUNT(*) END`;

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    let having = '';
    if (query.threshold !== undefined) {
      params.push(query.threshold);
      having = `HAVING ${answerRateExpr} < $${params.length}`;
    }

    const sql =
      `SELECT q.name AS queue_name, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'answered')::int AS answered, ` +
      `COUNT(*)::int AS total, ` +
      `${answerRateExpr} AS answer_rate ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `GROUP BY q.id, q.name ${having} ` +
      `ORDER BY answer_rate ASC, q.name ASC`;

    const result = await this.pool.query(sql, params);
    return result.rows.map((row) => {
      const r = row as Record<string, unknown>;
      return {
        queueName: String(r.queue_name ?? ''),
        answered: r.answered === null || r.answered === undefined ? 0 : Number(r.answered),
        total: r.total === null || r.total === undefined ? 0 : Number(r.total),
        answerRate: r.answer_rate === null || r.answer_rate === undefined ? 0 : Number(r.answer_rate),
      };
    });
  }
}