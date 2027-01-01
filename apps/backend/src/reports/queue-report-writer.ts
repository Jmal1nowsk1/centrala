import type { DerivedReport } from './queue-report-deriver.js';

/** Minimalny kontrakt PG (strukturalnie zgodny z pg.Pool.query) — bez zależności w kodzie. */
export interface PgLikePool {
  query(sql: string, params: unknown[]): Promise<{ rows: unknown[]; rowCount: number | null }>;
}

/**
 * Zapis wyników rozmów w kolejce do `queue_call_reports` (Etap 4).
 *
 * Idempotencja (AGENTS.md — zdarzenia AMI edge-triggered): INSERT ... ON CONFLICT DO NOTHING
 * na unikalnym kluczu (queue_id, source_unique_id). Ten sam wiersz raportu nigdy nie duplikuje.
 */
export class QueueReportWriter {
  constructor(private readonly pool: PgLikePool) {}

  async write(report: DerivedReport): Promise<'inserted' | 'duplicate' | 'unknown_queue'> {
    const queueId = await this.resolveQueueId(report.queueName);
    if (queueId === null) return 'unknown_queue';

    const result = await this.pool.query(
      `INSERT INTO queue_call_reports (queue_id, outcome, occurred_at, source_unique_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (queue_id, source_unique_id) DO NOTHING
       RETURNING id`,
      [queueId, report.outcome, report.occurredAt, report.sourceId],
    );
    return (result.rowCount ?? 0) > 0 ? 'inserted' : 'duplicate';
  }

  private async resolveQueueId(queueName: string): Promise<number | null> {
    const result = await this.pool.query('SELECT id FROM queues WHERE name = $1', [queueName]);
    const rows = result.rows as { id: unknown }[];
    const row = rows[0];
    if (row === undefined) return null;
    return typeof row.id === 'number' ? row.id : Number(row.id);
  }
}