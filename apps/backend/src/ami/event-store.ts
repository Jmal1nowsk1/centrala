import type { AmiEventRecord } from './client.js';

/** Minimalny kontrakt PG (strukturalnie zgodny z pg.Pool.query) — bez zależności w kodzie. */
export interface PgLikePool {
  query(sql: string, params: unknown[]): Promise<{ rowCount: number | null }>;
}

/**
 * Idempotentny zapis zdarzeń AMI do Postgresa.
 *
 * Zdarzenia AMI są edge-triggered ("may arrive twice / out of order" — AGENTS.md),
 * dlatego zapis używa INSERT ... ON CONFLICT DO NOTHING na unikalnym kluczu (event, unique_id).
 * Powtórka tego samego zdarzenia nie tworzy duplikatu wiersza.
 */
export class AmiEventStore {
  constructor(private readonly pool: PgLikePool) {}

  async save(event: AmiEventRecord): Promise<'inserted' | 'duplicate'> {
    const uniqueId = event.headers['UniqueId'] ?? null;
    const result = await this.pool.query(
      `INSERT INTO asterisk_events (event, unique_id, headers, received_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (event, COALESCE(unique_id, '')) DO NOTHING
       RETURNING id`,
      [event.event, uniqueId, event.headers, event.receivedAt],
    );
    return ((result.rowCount ?? 0) > 0 ? 'inserted' : 'duplicate') as 'inserted' | 'duplicate';
  }
}