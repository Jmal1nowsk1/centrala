import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QueueReportWriter } from '../src/reports/queue-report-writer.js';
import { deriveQueueReport } from '../src/reports/queue-report-deriver.js';
import type { AmiEventRecord } from '../src/ami/client.js';

/**
 * FakePool rozesprzęga zapytania wg SQL: lookup kolejki (FROM queues) zwraca queueLookupRows,
 * a INSERT do queue_call_reports zwraca insertRows. Dzięki temu testy kontrolują obie warstwy
 * osobno: "kolejka istnieje?" i "czy wiersz już istniał (ON CONFLICT → 0 wierszy)".
 */
class FakePool {
  public readonly queries: { sql: string; params: unknown[] }[] = [];
  constructor(
    private readonly queueLookupRows: { id: number }[],
    private readonly insertRows: { id: number }[] = [],
  ) {}
  async query(sql: string, params: unknown[]): Promise<{ rows: { id?: number }[]; rowCount: number }> {
    this.queries.push({ sql, params });
    const isQueueLookup = sql.includes('FROM queues');
    const rows = isQueueLookup ? this.queueLookupRows : this.insertRows;
    return { rows, rowCount: rows.length };
  }
}

function dialEnd(headers: Record<string, string>): AmiEventRecord {
  return {
    eventId: 'test',
    event: 'DialEnd',
    privilegedEvent: true,
    headers,
    receivedAt: new Date('2027-01-01T12:00:00Z'),
  };
}

test('QueueReportWriter: DialEnd → INSERT z ON CONFLICT DO NOTHING (idempotentny)', async () => {
  const pool = new FakePool([{ id: 1 }], [{ id: 7 }]);
  const writer = new QueueReportWriter(pool);
  const derived = deriveQueueReport(dialEnd({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED', UniqueId: 'abc' }));
  assert.ok(derived !== null);

  const status = await writer.write(derived);
  assert.equal(status, 'inserted');
  const insert = pool.queries[1];
  assert.ok(insert !== undefined);
  assert.match(insert.sql, /ON CONFLICT \(queue_id, source_unique_id\) DO NOTHING/);
  assert.equal(insert.params[0], 1, 'queue_id resolver → id kolejki');
  assert.equal(insert.params[1], 'answered');
  assert.equal(insert.params[3], 'abc', 'source_unique_id = UniqueId zdarzenia');
});

test('QueueReportWriter: duplikat zdarzenia → duplicate (ON CONFLICT → 0 wierszy)', async () => {
  const pool = new FakePool([{ id: 1 }], []); // INSERT ... ON CONFLICT → brak wiersza
  const writer = new QueueReportWriter(pool);
  const derived = deriveQueueReport(dialEnd({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED', UniqueId: 'abc' }));
  assert.ok(derived !== null);
  assert.equal(await writer.write(derived), 'duplicate');
});

test('QueueReportWriter: nieznana kolejka → unknown_queue, brak INSERT do raportów', async () => {
  const pool = new FakePool([], [{ id: 7 }]); // queue lookup → pusto, insert nie wywoływany
  const writer = new QueueReportWriter(pool);
  const derived = deriveQueueReport(dialEnd({ Queue: 'ghost-queue', DialStatus: 'ANSWERED' }));
  assert.ok(derived !== null);
  assert.equal(await writer.write(derived), 'unknown_queue');
  assert.equal(pool.queries.length, 1, 'tylko lookup kolejki, bez INSERT');
});