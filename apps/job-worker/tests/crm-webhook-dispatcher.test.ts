import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CrmWebhookDispatcher } from '../src/crm-webhook-dispatcher.js';
import type { QueueWebhookPayload } from '../src/queue-event-classifier.js';

const payload: QueueWebhookPayload = {
  queue: 'callcenter-queue',
  outcome: 'answered',
  uniqueId: 'uid-1',
  dialStatus: 'ANSWERED',
  occurredAt: '2027-01-01T10:00:00.000Z',
};

/** Rejestruje wywołania POST i zwraca zadany status (lub rzuca, gdy simulateFailure). */
class FakePoster {
  public readonly posts: { url: string; body: string }[] = [];
  constructor(private readonly fail: boolean) {}
  async post(url: string, body: string): Promise<void> {
    if (this.fail) throw new Error('connection refused');
    this.posts.push({ url, body });
  }
}

test('CrmWebhookDispatcher: sukces → true, payload wysłany jako JSON', async () => {
  const poster = new FakePoster(false);
  const dispatcher = new CrmWebhookDispatcher(poster, 'https://crm.example/hooks');
  assert.equal(await dispatcher.dispatch(payload), true);
  assert.equal(poster.posts.length, 1);
  assert.equal(poster.posts[0]!.url, 'https://crm.example/hooks');
  assert.deepEqual(JSON.parse(poster.posts[0]!.body), payload);
});

test('CrmWebhookDispatcher: błąd HTTP → false, wyjątek nie propaguje (AGENTS.md)', async () => {
  const dispatcher = new CrmWebhookDispatcher(new FakePoster(true), 'https://crm.example/hooks');
  assert.equal(await dispatcher.dispatch(payload), false);
});

test('CrmWebhookDispatcher: brak CRM w konfiguracji → false (degradacja, bez wyjątku)', async () => {
  const dispatcher = new CrmWebhookDispatcher(new FakePoster(false), undefined);
  assert.equal(await dispatcher.dispatch(payload), false);
});