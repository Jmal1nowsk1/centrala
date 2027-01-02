import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CallsReportController } from '../src/rest/calls-report-controller.js';
import { CallsReportQueryService } from '../src/rest/calls-report-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolerem szczegółowej listy rozmów (reszta tras pozostaje nieaktywna). */
function restServerWithCallsReport(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined,
    new CallsReportController(new CallsReportQueryService(pool)),
  );
}

test('GET /api/v1/reports/calls zwraca szczegóły wszystkich rozmów (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([
    { queue_id: 1, queue_name: 'callcenter-queue', id: 10, outcome: 'answered', occurred_at: new Date('2026-01-01T10:00:00Z') },
    { queue_id: 1, queue_name: 'callcenter-queue', id: 11, outcome: 'abandoned', occurred_at: new Date('2026-01-01T10:05:00Z') },
  ]);
  const server = restServerWithCallsReport(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/reports/calls?queue=callcenter`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { calls: Array<{ queue_name: string; id: number; outcome: string; occurred_at: string }> };
    assert.equal(payload.calls.length, 2);
    assert.equal(payload.calls[0]!.queue_name, 'callcenter-queue');
    assert.equal(payload.calls[0]!.id, 10);
    assert.equal(payload.calls[0]!.outcome, 'answered');
    assert.match(payload.calls[0]!.occurred_at, /^2026-01-01T10:00:00/);
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL ILIKE (brak surowej interpolacji)', async () => {
  const pool = new FakePool();
  const controller = new CallsReportController(new CallsReportQueryService(pool));
  const res = fakeRes();

  await controller.listCalls({ url: '/api/v1/reports/calls?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%sales%']);
});

test('brak filtrów: bez warunku outcome (wszystkie wyniki łącznie)', async () => {
  const pool = new FakePool();
  const controller = new CallsReportController(new CallsReportQueryService(pool));
  const res = fakeRes();

  await controller.listCalls({ url: '/api/v1/reports/calls' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, []);
  assert.ok(!pool.lastSql.includes('outcome ='));
});

test('pusty ciąg queue → 400 (walidacja zod)', async () => {
  const controller = new CallsReportController(new CallsReportQueryService(new FakePool()));
  const res = fakeRes();

  await controller.listCalls({ url: '/api/v1/reports/calls?queue=' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą listą (best-effort, AGENTS.md)', async () => {
  const controller = new CallsReportController(new CallsReportQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listCalls({ url: '/api/v1/reports/calls' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { calls: unknown[] };
  assert.deepEqual(payload.calls, []);
});