import type { AbandonRateTrendQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface AbandonRateTrendPoint {
  day: string;
  abandoned: number;
  total: number;
  abandonRate: number;
}

/**
 * Dzienny trend wskaźnika porzuceń (abandon rate) z raportów kolejek (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje `GET /api/v1/reports/abandon-rate` (jeden zbiorczy wskaźnik) i `GET /api/v1/reports/daily`
 * (podział liczników): ten endpoint zwraca szereg dzienny z wskaźnikiem abandonRate = abandoned / total
 * (0 gdy w danym dniu brak rozmów), rosnąco wg daty.
 */
export class AbandonRateTrendQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listAbandonRateTrend(query: AbandonRateTrendQuery): Promise<AbandonRateTrendPoint[]> {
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
      `SELECT (r.occurred_at AT TIME ZONE 'UTC')::date AS day, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::int AS abandoned, ` +
      `COUNT(*)::int AS total, ` +
      `CASE WHEN COUNT(*) = 0 THEN 0 ` +
      `ELSE COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::numeric / COUNT(*) END AS abandon_rate ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `GROUP BY day ORDER BY day`;

    const result = await this.pool.query(sql, params);
    return result.rows.map((row) => {
      const record = row as Record<string, unknown>;
      return {
        day: String(record.day ?? ''),
        abandoned: record.abandoned === null || record.abandoned === undefined ? 0 : Number(record.abandoned),
        total: record.total === null || record.total === undefined ? 0 : Number(record.total),
        abandonRate: record.abandon_rate === null || record.abandon_rate === undefined ? 0 : Number(record.abandon_rate),
      };
    });
  }
}