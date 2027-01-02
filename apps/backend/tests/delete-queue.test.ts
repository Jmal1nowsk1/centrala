import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { DeleteQueueService } from '../src/queues/delete-queue-service.js';
import { DeleteQueueController } from '../src/rest/delete-queue-controller.js';
import { RestServer } from '../src/rest/server.js';
import { EventsQueryService } from '../src/rest/events-query-service.js';
import { EventsController } from '../src/rest/events-controller.js';

class FakePool {
  public readonly queries: { sql: string; params: unknown[] }[] = [];

  constructor(
    private readonly existingQueue: boolean = true,
    private readonly rowCount: number = 1,
  ) {}

  async query(sql: string, params: unknown[]): Promise<{ rows: unknown[]; rowCount: number }> {
    this.queries.push({ sql, params });
    const rows = /^\s*SELECT id FROM queues/i.test(sql) && this.existingQueue ? [{ id: 7 }] : [];
    return { rows, rowCount: this.rowCount };
  }
}

class ThrowingPool {
  async query(): Promise<{ rows: unknown[]; rowCount: number }> {
    throw new Error('db down');
  }
}

/** Fałszywe żądanie HTTP: udostępnia url + ciało jako strumień (for await w kontrolerze). */
function fakeReq(url: string, body: string): import('node:http').IncomingMessage {
  const stream = Readable.from([Buffer.from(body)]);
  return Object.assign(stream, { url, method: 'POST' }) as unknown as import('node:http').IncomingMessage;
}

interface FakeRes {
  statusCode: number;
  body: string;
  writeHead(code: number): void;
  end(chunk?: string): void;
}

function fakeRes(): FakeRes {
  const res = {
    statusCode: 0,
    body: '',
    writeHead(code: number): void { res.statusCode = code; },
    end(chunk?: string): void { if (chunk !== undefined) res.body += chunk; },
  };
  return res;
}

function controllerWithPool(pool: unknown): DeleteQueueController {
  return new DeleteQueueController(
    new DeleteQueueService(pool as ConstructorParameters<typeof DeleteQueueService>[0]),
  );
}

test('DeleteQueueService: DELETE members + reports + queue (FK-safe), best-effort', async () => {
  const pool = new FakePool();
  const result = await new DeleteQueueService(pool).deleteQueue({ name: 'sales' });
  assert.equal(result.ok, true);
  assert.equal(result.queue, 'sales');
  const sqls = pool.queries.map((q) => q.sql);
  assert.ok(sqls.some((s) => /DELETE FROM queue_members WHERE queue_id/.test(s)));
  assert.ok(sqls.some((s) => /DELETE FROM queue_call_reports WHERE queue_id/.test(s)));
  assert.ok(sqls.some((s) => /DELETE FROM queues WHERE id/.test(s)));
});

test('DeleteQueueService: brak kolejki → ok:false (queue_not_found), bez DELETE', async () => {
  const pool = new FakePool(false);
  const result = await new DeleteQueueService(pool).deleteQueue({ name: 'ghost' });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'queue_not_found');
  assert.equal(pool.queries.filter((q) => /^\s*DELETE/i.test(q.sql)).length, 0);
});

test('DeleteQueueService: awaria zapisu → ok:false, wyjątek nie wychodzi (AGENTS.md)', async () => {
  const result = await new DeleteQueueService(new ThrowingPool()).deleteQueue({ name: 'sales' });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'delete_failed');
});

test('POST /api/v1/queues/delete przez prawdziwy HTTP → 200 {ok:true}', async () => {
  const server = new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    new DeleteQueueController(new DeleteQueueService(new FakePool())),
  );
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'support' }),
    });
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { ok: boolean; queue: string };
    assert.equal(payload.ok, true);
    assert.equal(payload.queue, 'support');
  } finally {
    httpServer.close();
  }
});

test('POST /api/v1/queues/delete: brak name → 400 validation_failed (zod)', async () => {
  const res = fakeRes();
  await controllerWithPool(new FakePool())
    .deleteQueue(fakeReq('/api/v1/queues/delete', JSON.stringify({})) as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /validation_failed/);
});

test('POST /api/v1/queues/delete: niepoprawny JSON → 400 invalid_json', async () => {
  const res = fakeRes();
  const controller = controllerWithPool(new FakePool());
  await controller.deleteQueue(fakeReq('/api/v1/queues/delete', '{not json'), res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /invalid_json/);
});