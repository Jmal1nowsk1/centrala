import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BullQueueAdapter } from '../src/queue-adapter.js';
import type { QueueWebhookPayload } from '../src/queue-event-classifier.js';

const payload: QueueWebhookPayload = {
  queue: 'callcenter-queue',
  outcome: 'answered',
  uniqueId: 'uid-1',
  dialStatus: 'ANSWERED',
  occurredAt: '2027-01-01T10:00:00.000Z',
};

class RecordingQueue {
  public readonly jobs: { name: string; data: unknown }[] = [];
  public failNext = false;
  async add(name: string, data: unknown): Promise<unknown> {
    if (this.failNext) throw new Error('Redis down');
    this.jobs.push({ name, data });
    return { id: this.jobs.length };
  }
}

test('BullQueueAdapter: enqueue → job w kolejce "queue-events"', async () => {
  const queue = new RecordingQueue();
  const adapter = new BullQueueAdapter(queue);
  assert.equal(await adapter.enqueue(payload), true);
  assert.equal(queue.jobs.length, 1);
  assert.equal(queue.jobs[0]!.name, 'queue-events');
  assert.deepEqual(queue.jobs[0]!.data, payload);
});

test('BullQueueAdapter: awaria kolejki → false, bez wyjątku (AGENTS.md)', async () => {
  const queue = new RecordingQueue();
  queue.failNext = true;
  const adapter = new BullQueueAdapter(queue);
  assert.equal(await adapter.enqueue(payload), false);
});

test('BullQueueAdapter: brak Redis (null) → false, bez enqueue', async () => {
  const adapter = new BullQueueAdapter(null);
  assert.equal(await adapter.enqueue(payload), false);
});