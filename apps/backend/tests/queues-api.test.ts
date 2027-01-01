import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventsQueryService } from '../src/rest/events-query-service.js';
import { EventsController } from '../src/rest/events-controller.js';
import { QueuesQueryService } from '../src/rest/queues-query-service.js';
import { QueuesController } from '../src/rest/queues-controller.js';
import { RestServer } from '../src/rest/server.js';

class FakePool {
  public lastSql = '';
  public lastParams: unknown[] = [];

  constructor(private readonly rows: unknown[] = []) {}

  async query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> {
    this.lastSql = sql;
    this.lastParams = params;
    return { rows: this.rows };
  }
}

test('REST: GET /api/v1/queues zwraca listę kolejek (prawdziwy HTTP)', async () => {
  const pool = new FakePool([
    { id: 1, name: 'callcenter-queue', strategy: 'ringall', timeout: 15, member_count: 2, created_at: new Date('2026-01-01T10:00:00Z') },
  ]);
  const service = new QueuesQueryService(pool);
  const controller = new QueuesController(service);
  const eventsController = new EventsController(new EventsQueryService(new FakePool()));
  const server = new RestServer(eventsController, controller);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { queues: unknown[] };
    assert.equal(payload.queues.length, 1);
  } finally {
    httpServer.close();
  }
});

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

test('REST: nieznany strategy → 400 (walidacja)', async () => {
  const controller = new QueuesController(new QueuesQueryService(new FakePool()));
  const res = fakeRes();

  await controller.list({ url: '/api/v1/queues?strategy=bogus' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('REST: filtr name buduje poprawny SQL ILIKE', async () => {
  const pool = new FakePool();
  const service = new QueuesQueryService(pool);
  const controller = new QueuesController(service);
  const res = fakeRes();

  await controller.list({ url: '/api/v1/queues?name=callcenter' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%callcenter%']);
});
