import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AvailableMembersController } from '../src/rest/available-members-controller.js';
import { AvailableMembersQueryService } from '../src/rest/available-members-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolerem dostępnych członków (reszta tras pozostaje nieaktywna). */
function restServerWithAvailableMembers(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined,
    new AvailableMembersController(new AvailableMembersQueryService(pool)),
  );
}

test('GET /api/v1/queues/members/available zwraca dostępnych członków (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([
    { queue_name: 'callcenter-queue', endpoint: 'PJSIP/101', paused: false },
  ]);
  const server = restServerWithAvailableMembers(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues/members/available?queue=callcenter-queue`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { members: Array<{ queue_name: string; endpoint: string; paused: boolean }> };
    assert.equal(payload.members.length, 1);
    assert.equal(payload.members[0]!.queue_name, 'callcenter-queue');
    assert.equal(payload.members[0]!.endpoint, 'PJSIP/101');
    assert.equal(payload.members[0]!.paused, false);
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL (brak surowej interpolacji)', async () => {
  const pool = new FakePool();
  const controller = new AvailableMembersController(new AvailableMembersQueryService(pool));
  const res = fakeRes();

  await controller.listAvailableMembers({ url: '/api/v1/queues/members/available?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name = \$1/);
  assert.deepEqual(pool.lastParams, ['sales']);
});

test('brak filtrów: bez filtra queue (wszystkie kolejki)', async () => {
  const pool = new FakePool();
  const controller = new AvailableMembersController(new AvailableMembersQueryService(pool));
  const res = fakeRes();

  await controller.listAvailableMembers({ url: '/api/v1/queues/members/available' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, []);
  assert.ok(!pool.lastSql.includes('q.name = $'));
});

test('pusty ciąg queue → 400 (walidacja zod)', async () => {
  const controller = new AvailableMembersController(new AvailableMembersQueryService(new FakePool()));
  const res = fakeRes();

  await controller.listAvailableMembers({ url: '/api/v1/queues/members/available?queue=' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą listą (best-effort, AGENTS.md)', async () => {
  const controller = new AvailableMembersController(new AvailableMembersQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listAvailableMembers({ url: '/api/v1/queues/members/available' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { members: unknown[] };
  assert.deepEqual(payload.members, []);
});