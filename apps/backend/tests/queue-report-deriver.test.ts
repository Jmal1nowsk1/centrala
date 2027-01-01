import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AmiEventRecord } from '../src/ami/client.js';
import { deriveQueueReport } from '../src/reports/queue-report-deriver.js';

/**
 * Testy czystej funkcji klasyfikacji raportów kolejek (Etap 4).
 *
 * Zdarzenia AMI są edge-triggered (AGENTS.md), więc funkcja musi być deterministyczna:
 * to samo zdarzenie → ten sam wynik; brak nagłówka Queue → brak wiersza (null).
 */
function event(headers: Record<string, string>): AmiEventRecord {
  return {
    eventId: 'test',
    event: 'DialEnd',
    privilegedEvent: true,
    headers,
    receivedAt: new Date('2027-01-01T12:00:00Z'),
  };
}

test('DialEnd z ANSWERED → answered', () => {
  const derived = deriveQueueReport(event({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED' }));
  assert.notEqual(derived, null);
  assert.equal(derived?.outcome, 'answered');
  assert.equal(derived?.queueName, 'callcenter-queue');
});

test('DialEnd z ORIGINATE_CANCEL → abandoned', () => {
  const derived = deriveQueueReport(event({ Queue: 'callcenter-queue', DialStatus: 'ORIGINATE_CANCEL' }));
  assert.equal(derived?.outcome, 'abandoned');
});

test('DialEnd z BUSY → other (fallback klasyfikacji)', () => {
  const derived = deriveQueueReport(event({ Queue: 'callcenter-queue', DialStatus: 'BUSY' }));
  assert.equal(derived?.outcome, 'other');
});

test('brak nagłówka Queue → null (kolejka nieznana)', () => {
  const derived = deriveQueueReport(event({ DialStatus: 'ANSWERED' }));
  assert.equal(derived, null);
});

test('inne zdarzenie niż DialEnd → null', () => {
  const notDialEnd = deriveQueueReport({ ...event({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED' }), event: 'Dial' });
  assert.equal(notDialEnd, null);
});

test('idempotencja logiczna: ten sam event → ten sam DerivedReport (deep equal)', () => {
  const a = deriveQueueReport(event({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED' }));
  const b = deriveQueueReport(event({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED' }));
  assert.deepEqual(a, b);
});

test('sourceId: preferuje UniqueId, spadek do nazwy zdarzenia', () => {
  const withId = deriveQueueReport(event({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED', UniqueId: 'abc-123' }));
  assert.equal(withId?.sourceId, 'abc-123');
  const noId = deriveQueueReport(event({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED' }));
  assert.equal(noId?.sourceId, 'DialEnd');
});