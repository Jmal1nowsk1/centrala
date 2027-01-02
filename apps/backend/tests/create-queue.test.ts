import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { CreateQueueService } from '../src/queues/create-queue-service.js';
import { CreateQueueController } from '../src/rest/create-queue-controller.js';
import { RestServer } from '../src/rest/server.js';
import { EventsQueryService } from '../src/rest/events-query-service.js';
import { EventsController } from '../src/rest/events-controller.js';

class FakePool {
  public lastSql = '';
  public lastParams: unknown[] = [];
  public insertCount = 0;

  constructor(
    private readonly rows: unknown[] = [],
    private readonly rowCount: number = 1,
  ) {}

  async query(sql: string, params: unknown[]): Promise<{ rows: unknown[]; rowCount: number }> {
    this.lastSql = sql;
    this.lastParams = params;
    if (/^\s*INSERT/i.test(sql)) this.insertCount += 1;
    return { rows: this.rows, rowCount: this.rowCount };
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

function controllerWithPool(pool: unknown): CreateQueueController {
  return new CreateQueueController(
    new CreateQueueService(pool as ConstructorParameters<typeof CreateQueueService>[0]),
  );
}

test('CreateQueueService: nowa kolejka → INSERT do queues z domyślną strategią ringall', async () => {
  const pool = new FakePool([]);
  const result = await new CreateQueueService(pool).createQueue({ name: 'sales' });
  assert.equal(result.ok, true);
  assert.equal(result.queue, 'sales');
  assert.match(pool.lastSql, /INSERT INTO queues \(name, strategy\)/);
  assert.deepEqual(pool.lastParams, ['sales', 'ringall']);
});

test('CreateQueueService: kolejka już istnieje → ok:false (queue_exists), bez INSERT', async () => {
  const pool = new FakePool([{ id: 5 }], 1);
  const result = await new CreateQueueService(pool).createQueue({ name: 'sales', strategy: 'rrmemory' });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'queue_exists');
  assert.equal(pool.insertCount, 0);
});

test('CreateQueueService: awaria zapisu → ok:false, wyjątek nie wychodzi (AGENTS.md)', async () => {
  const result = await new CreateQueueService(new ThrowingPool()).createQueue({ name: 'sales' });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'insert_failed');
});

test('POST /api/v1/queues przez prawdziwy HTTP → 200 {ok:true}', async () => {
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
    new CreateQueueController(new CreateQueueService(new FakePool([]))),
  );
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues`, {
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

test('POST /api/v1/queues: brak name → 400 validation_failed (zod)', async () => {
  const res = fakeRes();
  await controllerWithPool(new FakePool([]))
    .createQueue(fakeReq('/api/v1/queues', JSON.stringify({ strategy: 'ringall' })) as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /validation_failed/);
});

test('POST /api/v1/queues: niepoprawny JSON → 400 invalid_json', async () => {
  const res = fakeRes();
  const controller = controllerWithPool(new FakePool([]));
  await controller.createQueue(fakeReq('/api/v1/queues', '{not json'), res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /invalid_json/);
});