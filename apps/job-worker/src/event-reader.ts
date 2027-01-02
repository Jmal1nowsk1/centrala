/**
 * Czytnik nowych zdarzeń z tabeli `asterisk_events` (Etap 4).
 *
 * Zdarzenia są zapisywane idempotentnie przez klienta AMI (UNIQUE na event+unique_id), więc tabela
 * `asterisk_events` jest źródłem prawdy. Job-worker odczytuje tylko wiersze z id > watermark,
 * dzięki temu polling jest deterministyczny i nie duplikuje wsadu do kolejki BullMQ.
 */

export interface AsteriskEventRow {
  id: string;
  event: string;
  uniqueId: string | null;
  headers: Record<string, string>;
  receivedAt: Date;
}

/** Minimalny kontrakt PG (strukturalnie zgodny z pg.Pool.query) — bez zależności w kodzie domenowym. */
export interface PgLikePool {
  query(sql: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

export class AsteriskEventReader {
  constructor(private readonly pool: PgLikePool) {}

  /**
   * Zwraca nowe wiersze (id > watermark) oraz nowy watermark = max(id) z tej partii.
   * Zwraca pusty zestaw, gdy brak nowych zdarzeń — polling pozostaje bezpieczny i deterministyczny.
   */
  async readNewEvents(watermark: string): Promise<{ events: AsteriskEventRow[]; watermark: string }> {
    const result = await this.pool.query(
      `SELECT id::text AS id, event, unique_id, headers, received_at
         FROM asterisk_events
        WHERE id > $1::bigint
        ORDER BY id
        ASC`,
      [watermark],
    );

    const events: AsteriskEventRow[] = result.rows.map((row) => ({
      id: String(row['id']),
      event: String(row['event']),
      uniqueId: row['unique_id'] == null ? null : String(row['unique_id']),
      headers: (row['headers'] ?? {}) as Record<string, string>,
      receivedAt: row['received_at'] instanceof Date ? row['received_at'] : new Date(String(row['received_at'])),
    }));

    const maxId = events.reduce<string>((acc, ev) => (compareBigInt(acc, ev.id) < 0 ? ev.id : acc), watermark);
    return { events, watermark: maxId };
  }
}

/** Porównanie liczb całkowitych zakodowanych jako tekst (zapis w BIGINT); zwraca -1/0/1 jak comparator. */
function compareBigInt(a: string, b: string): number {
  const an = BigInt(a);
  const bn = BigInt(b);
  if (an < bn) return -1;
  if (an > bn) return 1;
  return 0;
}