import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AsteriskEventReader } from '../src/event-reader.js';
import type { AsteriskEventRow } from '../src/event-reader.js';

/** FakePool zwraca zadane wiersze i zapisuje wywołania SQL — kontrola, że watermark jest parametrem. */
class FakePool {
  public readonly queries: { sql: string; params: unknown[] }[] = [];
  constructor(private readonly rows: Record<string, unknown>[]) {}
  async query(sql: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] }> {
    this.queries.push({ sql, params });
    return { rows: this.rows };
  }
}

function row(id: number, event = 'DialEnd'): AsteriskEventRow {
  return {
    id: String(id),
    event,
    uniqueId: `uid-${id}`,
    headers: { Queue: 'callcenter-queue', DialStatus: 'ANSWERED' },
    receivedAt: new Date('2027-01-01T10:00:00Z'),
  };
}

test('AsteriskEventReader: zwraca wiersze i podnosi watermark do max(id)', async () => {
  const pool = new FakePool([{ id: 5, event: 'DialEnd', unique_id: 'a', headers: {}, received_at: new Date() }]);
  const reader = new AsteriskEventReader(pool);
  const { events, watermark } = await reader.readNewEvents('0');
  assert.equal(events.length, 1);
  assert.equal(watermark, '5');
  assert.match(pool.queries[0]!.sql, /id > \$1/);
  assert.equal(pool.queries[0]!.params[0], '0', 'watermark przekazany jako parametr zapytania');
});

test('AsteriskEventReader: brak nowych wierszy → pusta lista, watermark bez zmian', async () => {
  const pool = new FakePool([]);
  const reader = new AsteriskEventReader(pool);
  const { events, watermark } = await reader.readNewEvents('42');
  assert.equal(events.length, 0);
  assert.equal(watermark, '42', 'watermark nie cofa się, gdy brak nowych zdarzeń');
});

test('AsteriskEventReader: watermark = max(id) przy nieuporządkowanych wierszach', async () => {
  const pool = new FakePool([
    { id: 3, event: 'DialEnd', unique_id: 'a', headers: {}, received_at: new Date() },
    { id: 9, event: 'DialEnd', unique_id: 'b', headers: {}, received_at: new Date() },
    { id: 7, event: 'DialEnd', unique_id: 'c', headers: {}, received_at: new Date() },
  ]);
  const reader = new AsteriskEventReader(pool);
  const { watermark } = await reader.readNewEvents('0');
  assert.equal(watermark, '9', 'max po wartościach liczb, nie po leksykografii tekstu');
});