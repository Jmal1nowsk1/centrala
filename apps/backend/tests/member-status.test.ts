import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemberStatusController } from '../src/rest/member-status-controller.js';
import { MemberStatusQueryService } from '../src/rest/member-status-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolerem podglądu stanu (reszta tras pozostaje nieaktywna). */
function restServerWithMemberStatus(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined,
    new MemberStatusController(new MemberStatusQueryService(pool)),
  );
}

test('GET /api/v1/queues/members/status zwraca stan członków (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([
    { queue_name: 'callcenter-queue', endpoint: 'PJSIP/101', paused: false },
  ]);
  const server = restServerWithMemberStatus(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues/members/status?queue=callcenter-queue`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { members: Array<{ queue_name: string; endpoint: string; paused: boolean }> };
    assert.equal(payload.members.length, 1);
    assert.equal(payload.members[0]!.endpoint, 'PJSIP/101');
    assert.equal(payload.members[0]!.paused, false);
  } finally {
    httpServer.close();
  }
});

test('filtr endpoint buduje parametryzowany SQL (brak surowej interpolacji)', async () => {
  const pool = new FakePool();
  const controller = new MemberStatusController(new MemberStatusQueryService(pool));
  const res = fakeRes();

  await controller.listMemberStatus({ url: '/api/v1/queues/members/status?endpoint=PJSIP/101' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /m\.endpoint = \$1/);
  assert.deepEqual(pool.lastParams, ['PJSIP/101']);
});

test('oba filtry (queue + endpoint) są parametryzowane', async () => {
  const pool = new FakePool();
  const controller = new MemberStatusController(new MemberStatusQueryService(pool));
  const res = fakeRes();

  await controller.listMemberStatus({ url: '/api/v1/queues/members/status?queue=sales&endpoint=PJSIP/102' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name = \$1/);
  assert.match(pool.lastSql, /m\.endpoint = \$2/);
  assert.deepEqual(pool.lastParams, ['sales', 'PJSIP/102']);
});

test('filtr paused buduje parametryzowany SQL (warunek boolean)', async () => {
  const pool = new FakePool();
  const controller = new MemberStatusController(new MemberStatusQueryService(pool));
  const res = fakeRes();

  await controller.listMemberStatus({ url: '/api/v1/queues/members/status?paused=false' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /m\.paused = \$1::boolean/);
  assert.deepEqual(pool.lastParams, ['false']);
});

test('paused spoza zakresu (np. "1") → 400 (walidacja zod)', async () => {
  const controller = new MemberStatusController(new MemberStatusQueryService(new FakePool()));
  const res = fakeRes();

  await controller.listMemberStatus({ url: '/api/v1/queues/members/status?paused=1' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('brak filtrów: zapytanie bez WHERE (wszyscy członkowie)', async () => {
  const pool = new FakePool();
  const controller = new MemberStatusController(new MemberStatusQueryService(pool));
  const res = fakeRes();

  await controller.listMemberStatus({ url: '/api/v1/queues/members/status' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.ok(!pool.lastSql.includes('WHERE'));
});

test('pusty ciąg endpoint → 400 (walidacja zod)', async () => {
  const controller = new MemberStatusController(new MemberStatusQueryService(new FakePool()));
  const res = fakeRes();

  await controller.listMemberStatus({ url: '/api/v1/queues/members/status?endpoint=' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą listą (best-effort, AGENTS.md)', async () => {
  const controller = new MemberStatusController(new MemberStatusQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listMemberStatus({ url: '/api/v1/queues/members/status' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { members: unknown[] };
  assert.deepEqual(payload.members, []);
});