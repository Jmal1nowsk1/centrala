import type { AbandonRateQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface AbandonRateReport {
  answered: number;
  abandoned: number;
  other: number;
  total: number;
  abandonRate: number;
}

/**
 * Statystyka wskaźnika porzuceń (abandon rate) z raportów kolejek (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje wskaźnik odebrań `GET /api/v1/reports/answer-rate` oraz hierarchię raportów:
 * ten endpoint zwraca wskaźnik abandonRate = abandoned / total (0 gdy brak rozmów)
 * wraz z licznikami answered/abandoned/other/total.
 */
export class AbandonRateQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async getAbandonRate(query: AbandonRateQuery): Promise<AbandonRateReport> {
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
    const abandoned = row?.abandoned === null || row?.abandoned === undefined ? 0 : Number(row.abandoned);
    const total = row?.total === null || row?.total === undefined ? 0 : Number(row.total);
    return {
      answered,
      abandoned,
      other: row?.other === null || row?.other === undefined ? 0 : Number(row.other),
      total,
      abandonRate: total > 0 ? abandoned / total : 0,
    };
  }
}