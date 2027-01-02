import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyQueueWebhook } from '../src/queue-event-classifier.js';
import type { AsteriskEventRow } from '../src/event-reader.js';

function dialEnd(headers: Record<string, string>): AsteriskEventRow {
  return {
    id: '1',
    event: 'DialEnd',
    uniqueId: 'uid-1',
    headers,
    receivedAt: new Date('2027-01-01T10:00:00Z'),
  };
}

test('classifyQueueWebhook: DialEnd + ANSWERED → outcome=answered', () => {
  const payload = classifyQueueWebhook(dialEnd({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED' }));
  assert.notEqual(payload, null);
  assert.equal(payload!.outcome, 'answered');
  assert.equal(payload!.queue, 'callcenter-queue');
  assert.equal(payload!.uniqueId, 'uid-1');
  assert.equal(payload!.occurredAt, '2027-01-01T10:00:00.000Z');
});

test('classifyQueueWebhook: DialEnd + ORIGINATE_CANCEL → outcome=abandoned', () => {
  const payload = classifyQueueWebhook(dialEnd({ Queue: 'callcenter-queue', DialStatus: 'ORIGINATE_CANCEL' }));
  assert.equal(payload?.outcome, 'abandoned');
});

test('classifyQueueWebhook: DialEnd + inny DialStatus → outcome=other', () => {
  const payload = classifyQueueWebhook(dialEnd({ Queue: 'q', DialStatus: 'BUSY' }));
  assert.equal(payload?.outcome, 'other');
});

test('classifyQueueWebhook: zdarzenie inne niż DialEnd → null (brak webhooka)', () => {
  const row = dialEnd({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED' });
  row.event = 'DIAL_START';
  assert.equal(classifyQueueWebhook(row), null);
});

test('classifyQueueWebhook: DialEnd bez nagłówka Queue → null (brak wiersza raportu)', () => {
  assert.equal(classifyQueueWebhook(dialEnd({ DialStatus: 'ANSWERED' })), null);
});

test('classifyQueueWebhook: determinizm — to samo wejście → ten sam wynik (edge-triggered AMI)', () => {
  const row = dialEnd({ Queue: 'callcenter-queue', DialStatus: 'ANSWERED' });
  const a = classifyQueueWebhook(row);
  const b = classifyQueueWebhook(row);
  assert.deepStrictEqual(a, b);
});