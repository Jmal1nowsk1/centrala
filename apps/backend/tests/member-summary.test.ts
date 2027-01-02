import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemberSummaryController } from '../src/rest/member-summary-controller.js';
import { MemberSummaryQueryService } from '../src/rest/member-summary-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolerem agregacji stanu członków (reszta tras pozostaje nieaktywna). */
function restServerWithMemberSummary(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined,
    new MemberSummaryController(new MemberSummaryQueryService(pool)),
  );
}

test('GET /api/v1/queues/members/summary zwraca agregacje (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([
    { queue_name: 'callcenter-queue', total_members: 3, paused_members: 1, active_members: 2 },
  ]);
  const server = restServerWithMemberSummary(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues/members/summary?queue=callcenter-queue`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as {
      summaries: Array<{ queue_name: string; total_members: number; paused_members: number; active_members: number }>;
    };
    assert.equal(payload.summaries.length, 1);
    assert.equal(payload.summaries[0]!.queue_name, 'callcenter-queue');
    assert.equal(payload.summaries[0]!.total_members, 3);
    assert.equal(payload.summaries[0]!.paused_members, 1);
    assert.equal(payload.summaries[0]!.active_members, 2);
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL (brak surowej interpolacji)', async () => {
  const pool = new FakePool();
  const controller = new MemberSummaryController(new MemberSummaryQueryService(pool));
  const res = fakeRes();

  await controller.listMemberSummary({ url: '/api/v1/queues/members/summary?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name = \$1/);
  assert.deepEqual(pool.lastParams, ['sales']);
});

test('brak filtrów: zapytanie bez WHERE (wszystkie kolejki)', async () => {
  const pool = new FakePool();
  const controller = new MemberSummaryController(new MemberSummaryQueryService(pool));
  const res = fakeRes();

  await controller.listMemberSummary({ url: '/api/v1/queues/members/summary' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, []);
  assert.ok(!pool.lastSql.includes('q.name = $'));
});

test('pusty ciąg queue → 400 (walidacja zod)', async () => {
  const controller = new MemberSummaryController(new MemberSummaryQueryService(new FakePool()));
  const res = fakeRes();

  await controller.listMemberSummary({ url: '/api/v1/queues/members/summary?queue=' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą listą (best-effort, AGENTS.md)', async () => {
  const controller = new MemberSummaryController(new MemberSummaryQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listMemberSummary({ url: '/api/v1/queues/members/summary' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { summaries: unknown[] };
  assert.deepEqual(payload.summaries, []);
});