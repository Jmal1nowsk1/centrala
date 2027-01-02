import type { AbandonRateAlertsQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface AbandonRateAlertRow {
  queueName: string;
  abandoned: number;
  total: number;
  abandonRate: number;
}

/**
 * Alerty progowe wskaźnika porzuceń (abandon rate) z raportów kolejek (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje hierarchię raportów: `GET /api/v1/reports/answer-rate`, `GET /api/v1/reports/abandon-rate`,
 * `GET /api/v1/reports/answer-rate-alerts`, `GET /api/v1/reports/queue-ranking` i podziałami daily/hourly/monthly/
 * weekly/quarterly/yearly/day-of-week/business-hours: ten endpoint zwraca listę kolejek, których
 * wskaźnik porzuceń jest równy lub wyższy niż `threshold` (gdy podany), malejąco wg wskaźnika
 * (najgorsze najpierw), przy remisie po nazwie kolejki. Bez `threshold` zwraca wszystkie kolejki
 * (pusta lista = brak danych).
 */
export class AbandonRateAlertsQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listAbandonRateAlerts(query: AbandonRateAlertsQuery): Promise<AbandonRateAlertRow[]> {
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

    const abandonRateExpr =
      `CASE WHEN COUNT(*) = 0 THEN 0 ELSE COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::numeric / COUNT(*) END`;

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    let having = '';
    if (query.threshold !== undefined) {
      params.push(query.threshold);
      having = `HAVING ${abandonRateExpr} >= $${params.length}`;
    }

    const sql =
      `SELECT q.name AS queue_name, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::int AS abandoned, ` +
      `COUNT(*)::int AS total, ` +
      `${abandonRateExpr} AS abandon_rate ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `GROUP BY q.id, q.name ${having} ` +
      `ORDER BY abandon_rate DESC, q.name ASC`;

    const result = await this.pool.query(sql, params);
    return result.rows.map((row) => {
      const r = row as Record<string, unknown>;
      return {
        queueName: String(r.queue_name ?? ''),
        abandoned: r.abandoned === null || r.abandoned === undefined ? 0 : Number(r.abandoned),
        total: r.total === null || r.total === undefined ? 0 : Number(r.total),
        abandonRate: r.abandon_rate === null || r.abandon_rate === undefined ? 0 : Number(r.abandon_rate),
      };
    });
  }
}