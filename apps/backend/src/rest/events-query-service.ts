import type { ListEventsQuery } from './validation.js';

/** Minimalny kontrakt PG (strukturalnie zgodny z pg.Pool.query) — bez zależności w kodzie. */
export interface PgLikePool {
  query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface EventRow {
  id: number;
  event: string;
  unique_id: string | null;
  channel: string | null;
  received_at: Date;
}

/**
 * Warstwa logiki zapytań o zdarzenia (NIE HTTP — kontroler tylko transportuje).
 * Kolumna `channel` pochodzi z JSONB `headers->>'Channel'` (patrz migracja 001).
 */
export class EventsQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listEvents(query: ListEventsQuery): Promise<unknown[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.event !== undefined) {
      params.push(query.event);
      conditions.push(`event = $${params.length}`);
    }
    if (query.channel !== undefined) {
      params.push(`%${query.channel}%`);
      conditions.push(`headers->>'Channel' ILIKE $${params.length}`);
    }
    if (query.from !== undefined) {
      params.push(query.from);
      conditions.push(`received_at >= $${params.length}`);
    }
    if (query.to !== undefined) {
      params.push(query.to);
      conditions.push(`received_at <= $${params.length}`);
    }
    params.push(query.limit);

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT id, event, unique_id, headers->>'Channel' AS channel, received_at FROM asterisk_events ${where} ORDER BY received_at DESC LIMIT $${params.length}`;

    const result = await this.pool.query(sql, params);
    return result.rows;
  }
}