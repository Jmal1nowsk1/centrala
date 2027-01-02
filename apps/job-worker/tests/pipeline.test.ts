import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QueueEventPipeline } from '../src/pipeline.js';
import { CrmWebhookDispatcher } from '../src/crm-webhook-dispatcher.js';
import { BullQueueAdapter } from '../src/queue-adapter.js';
import type { AsteriskEventRow } from '../src/event-reader.js';
import type { QueueWebhookPayload } from '../src/queue-event-classifier.js';

/**
 * FakePool: zwraca tylko wiersze o id > watermark (parametr zapytania).
 * Dzięki temu testy dowodzą, że potok nie przetwarza tego samego zdarzenia dwukrotnie.
 */
class FakePool {
  public readonly rows: AsteriskEventRow[];
  public failingReads = 0;
  constructor(rows: AsteriskEventRow[]) {
    this.rows = rows;
  }
  async query(_sql: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] }> {
    if (this.failingReads > 0) {
      this.failingReads -= 1;
      throw new Error('PG connection reset');
    }
    const watermark = BigInt(String(params[0]));
    const rows = this.rows
      .filter((r) => BigInt(r.id) > watermark)
      .map((r) => ({
        id: r.id,
        event: r.event,
        unique_id: r.uniqueId,
        headers: r.headers,
        received_at: r.receivedAt,
      }));
    return { rows };
  }
}

/** Poster, który zawsze zawodzi — symuluje awarię CRM. */
class FailingPoster {
  async post(_url: string, _body: string): Promise<void> {
    throw new Error('CRM 503');
  }
}

/** Poster rejestrujący wysłane body — asercje na treści payloadu. */
class RecordingPoster {
  public readonly bodies: string[] = [];
  async post(_url: string, body: string): Promise<void> {
    this.bodies.push(body);
  }
}

/** Kolejka BullMQ jako pure recorder — asercje bez Redis. */
class RecordingQueue {
  public readonly jobs: unknown[] = [];
  async add(_name: string, data: unknown): Promise<unknown> {
    this.jobs.push(data);
    return { id: this.jobs.length };
  }
}

function dialEndRow(id: number, dialStatus: string, event = 'DialEnd'): AsteriskEventRow {
  return {
    id: String(id),
    event,
    uniqueId: `uid-${id}`,
    headers: { Queue: 'callcenter-queue', DialStatus: dialStatus },
    receivedAt: new Date('2027-01-01T10:00:00Z'),
  };
}

test('pipeline: DialEnd → payload webhooka + enqueue; ponowny poll → 0 (watermark)', async () => {
  const pool = new FakePool([dialEndRow(1, 'ANSWERED')]);
  const poster = new RecordingPoster();
  const queue = new RecordingQueue();
  const pipeline = new QueueEventPipeline(
    pool,
    new CrmWebhookDispatcher(poster, 'https://crm.test/hook'),
    new BullQueueAdapter(queue),
  );

  assert.equal(await pipeline.pollOnce(), 1, 'zwraca liczbę wygenerowanych payloadów');
  assert.equal(poster.bodies.length, 1);
  const sent = JSON.parse(poster.bodies[0]!) as QueueWebhookPayload;
  assert.equal(sent.queue, 'callcenter-queue');
  assert.equal(sent.outcome, 'answered');
  assert.equal(queue.jobs.length, 1);

  assert.equal(await pipeline.pollOnce(), 0, 'to samo zdarzenie nie generuje drugiego payloadu');
  assert.equal(poster.bodies.length, 1);
});

test('pipeline: awaria webhooków i brak Redis nie przerywają pollowania (AGENTS.md)', async () => {
  const pool = new FakePool([dialEndRow(1, 'ANSWERED')]);
  const pipeline = new QueueEventPipeline(
    pool,
    new CrmWebhookDispatcher(new FailingPoster(), 'https://crm.test/hook'),
    new BullQueueAdapter(null),
  );
  assert.equal(await pipeline.pollOnce(), 1, 'payload nadal się liczy mimo błędu dostaw');
});

test('pipeline: błąd odczytu PG → 0 bez wyjątku; następne pollowanie po ustąpieniu awarii zwraca payload', async () => {
  const pool = new FakePool([dialEndRow(1, 'ANSWERED')]);
  pool.failingReads = 1;
  const pipeline = new QueueEventPipeline(
    pool,
    new CrmWebhookDispatcher(new RecordingPoster(), 'https://crm.test/hook'),
    new BullQueueAdapter(new RecordingQueue()),
  );
  assert.equal(await pipeline.pollOnce(), 0, 'wyjątek PG jest gloszony, nie propagowany');
  assert.equal(await pipeline.pollOnce(), 1, 'po ustąpieniu awarii payload wraca');
});

test('pipeline: zdarzenie nie-DialEnd → brak payloadu, watermark nadal rośnie', async () => {
  const pool = new FakePool([dialEndRow(1, 'ANSWERED', 'DIAL_START'), dialEndRow(2, 'ORIGINATE_CANCEL')]);
  const pipeline = new QueueEventPipeline(
    pool,
    new CrmWebhookDispatcher(new RecordingPoster(), 'https://crm.test/hook'),
    new BullQueueAdapter(new RecordingQueue()),
  );
  assert.equal(await pipeline.pollOnce(), 1, 'tylko DialEnd generuje payload');
});