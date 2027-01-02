import type { ActiveCallsQuery } from './validation.js';

/** Minimalny kontrakt PG (strukturalnie zgodny z pg.Pool.query) — bez zależności w kodzie. */
export interface PgLikePool {
  query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface ActiveCallRow {
  unique_id: string | null;
  channel: string | null;
  started_at: Date | null;
  ended_at: Date | null;
}

/**
 * Warstwa logiki zapytań o aktywne rozmowy (NIE HTTP — kontroler tylko transportuje).
 *
 * Aktywna rozmowa = najnowszy DialStart/DialBegin bez DialEnd/DialHangup po nim.
 * Czyste zapytanie SQL do `asterisk_events` — deterministyczne, więc powtórka przy
 * restarcie nie tworzy sprzecznych wyników (zasada edge-triggered AMI z AGENTS.md).
 */
export class ActiveCallsQueryService {
  constructor(private readonly pool: PgLikePool) {}

  async listActiveCalls(query: ActiveCallsQuery): Promise<unknown[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.channel !== undefined) {
      params.push(`%${query.channel}%`);
      conditions.push(`channel ILIKE $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT unique_id,
                       channel,
                       started_at,
                       ended_at
                FROM (
                  SELECT unique_id,
                         headers->>'Channel' AS channel,
                         MAX(received_at) FILTER (WHERE event IN ('DialStart', 'DialBegin')) AS started_at,
                         MAX(received_at) FILTER (WHERE event IN ('DialEnd', 'DialHangup')) AS ended_at
                  FROM asterisk_events
                  WHERE unique_id IS NOT NULL
                  GROUP BY unique_id, headers->>'Channel'
                ) calls
                WHERE started_at IS NOT NULL
                  AND ended_at IS NULL
                  ${where}
                ORDER BY started_at DESC
                LIMIT $${params.length + 1}`;
    params.push(query.limit);

    const result = await this.pool.query(sql, params);
    return result.rows;
  }
}