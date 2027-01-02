import type { QueueRankingQuery } from './validation.js';
import type { PgLikePool } from './events-query-service.js';

export interface QueueRankingRow {
  rank: number;
  queueName: string;
  answered: number;
  abandoned: number;
  other: number;
  total: number;
  answerRate: number;
}

/**
 * Ranking kolejek wg statystyki raportów (NIE HTTP — kontroler tylko transportuje).
 * Tylko odczyt: SELECT do queue_call_reports (migracja 003) — zgodnie z AGENTS.md nie dotyka trwających rozmów.
 * Komplementuje hierarchię raportów: `GET /api/v1/reports/queues` (lista per-queue),
 * `GET /api/v1/reports/summary` (zbiorcza), `GET /api/v1/reports/daily`, `GET /api/v1/reports/hourly`,
 * `GET /api/v1/reports/monthly`, `GET /api/v1/reports/weekly`, `GET /api/v1/reports/quarterly`,
 * `GET /api/v1/reports/yearly`, `GET /api/v1/reports/day-of-week` i `GET /api/v1/reports/business-hours`:
 * ten endpoint zwraca posortowany ranking kolejek (malejąco wg liczbie odebranych,
 * przy remisie po nazwie kolejki) z licznikami answered/abandoned/other/total oraz
 * wskaźnikiem answerRate = answered / total (0 gdy brak rozmów).
 */
export class QueueRankingQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listQueueRanking(query: QueueRankingQuery): Promise<QueueRankingRow[]> {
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
      `SELECT q.name AS queue_name, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'answered')::int AS answered, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::int AS abandoned, ` +
      `COUNT(*) FILTER (WHERE r.outcome = 'other')::int AS other, ` +
      `COUNT(*)::int AS total ` +
      `FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id ${where} ` +
      `GROUP BY q.name ORDER BY answered DESC, q.name`;

    const result = await this.pool.query(sql, params);
    return result.rows.map((row, index) => {
      const record = row as Record<string, unknown>;
      const answered = record.answered === null || record.answered === undefined ? 0 : Number(record.answered);
      const total = record.total === null || record.total === undefined ? 0 : Number(record.total);
      return {
        rank: index + 1,
        queueName: record.queue_name === null || record.queue_name === undefined ? '' : String(record.queue_name),
        answered,
        abandoned: record.abandoned === null || record.abandoned === undefined ? 0 : Number(record.abandoned),
        other: record.other === null || record.other === undefined ? 0 : Number(record.other),
        total,
        answerRate: total > 0 ? answered / total : 0,
      };
    });
  }
}