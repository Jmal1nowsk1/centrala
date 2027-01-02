import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnsweredCallsController } from '../src/rest/answered-calls-controller.js';
import { AnsweredCallsQueryService } from '../src/rest/answered-calls-query-service.js';
import { RestServer } from '../src/rest/server.js';
import { EventsQueryService } from '../src/rest/events-query-service.js';
import { EventsController } from '../src/rest/events-controller.js';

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

class ThrowingPool {
  async query(): Promise<{ rows: unknown[] }> {
    throw new Error('db down');
  }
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

/** Buduje RestServer z włączonym tylko kontrolorem odebranych rozmów (reszta tras pozostaje nieaktywna). */
function restServerWithAnsweredCalls(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    new AnsweredCallsController(new AnsweredCallsQueryService(pool)),
  );
}

test('GET /api/v1/reports/answered-calls zwraca szczegóły odebranych rozmów (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([
    { queue_id: 1, queue_name: 'callcenter-queue', id: 10, occurred_at: new Date('2026-01-01T10:00:00Z') },
  ]);
  const server = restServerWithAnsweredCalls(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/reports/answered-calls?queue=callcenter`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { calls: Array<{ queue_name: string; id: number; occurred_at: string }> };
    assert.equal(payload.calls.length, 1);
    assert.equal(payload.calls[0]!.queue_name, 'callcenter-queue');
    assert.equal(payload.calls[0]!.id, 10);
    assert.match(payload.calls[0]!.occurred_at, /^2026-01-01T10:00:00/);
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL ILIKE (brak surowej interpolacji)', async () => {
  const pool = new FakePool();
  const controller = new AnsweredCallsController(new AnsweredCallsQueryService(pool));
  const res = fakeRes();

  await controller.listAnsweredCalls({ url: '/api/v1/reports/answered-calls?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name ILIKE \$2/);
  assert.deepEqual(pool.lastParams, ['answered', '%sales%']);
});

test('brak filtrów: wyłącznie warunek outcome = answered', async () => {
  const pool = new FakePool();
  const controller = new AnsweredCallsController(new AnsweredCallsQueryService(pool));
  const res = fakeRes();

  await controller.listAnsweredCalls({ url: '/api/v1/reports/answered-calls' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, ['answered']);
  assert.ok(!pool.lastSql.includes('ILIKE'));
});

test('pusty ciąg queue → 400 (walidacja zod)', async () => {
  const controller = new AnsweredCallsController(new AnsweredCallsQueryService(new FakePool()));
  const res = fakeRes();

  await controller.listAnsweredCalls({ url: '/api/v1/reports/answered-calls?queue=' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą listą (best-effort, AGENTS.md)', async () => {
  const controller = new AnsweredCallsController(new AnsweredCallsQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listAnsweredCalls({ url: '/api/v1/reports/answered-calls' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { calls: unknown[] };
  assert.deepEqual(payload.calls, []);
});