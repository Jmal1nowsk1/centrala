import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QueueMembersController } from '../src/rest/queue-members-controller.js';
import { QueueMembersQueryService } from '../src/rest/queue-members-query-service.js';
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

test('GET /api/v1/queues/members zwraca członków (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([
    { queue_name: 'callcenter-queue', endpoint: 'PJSIP/101', paused: false, created_at: new Date('2026-01-01T10:00:00Z') },
  ]);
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
    new QueueMembersController(new QueueMembersQueryService(pool)),
  );
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues/members?queue=callcenter-queue`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { members: Array<{ endpoint: string }> };
    assert.equal(payload.members.length, 1);
    assert.equal(payload.members[0]!.endpoint, 'PJSIP/101');
  } finally {
    httpServer.close();
  }
});

test('GET /api/v1/queues/members: limit spoza zakresu → 400 (walidacja zod)', async () => {
  const controller = new QueueMembersController(new QueueMembersQueryService(new FakePool()));
  const res = fakeRes();

  await controller.listMembers({ url: '/api/v1/queues/members?limit=999' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('filtr queue buduje poprawny SQL (parametryzowany)', async () => {
  const pool = new FakePool();
  const controller = new QueueMembersController(new QueueMembersQueryService(pool));
  const res = fakeRes();

  await controller.listMembers({ url: '/api/v1/queues/members?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name = \$1/);
  assert.deepEqual(pool.lastParams, ['sales', 100, 0]);
});

test('GET /api/v1/queues/members: offset dodaje paginację SQL (limit/OFFSET parametryzowane)', async () => {
  const pool = new FakePool();
  const controller = new QueueMembersController(new QueueMembersQueryService(pool));
  const res = fakeRes();

  await controller.listMembers({ url: '/api/v1/queues/members?limit=20&offset=40' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /LIMIT \$\d+ OFFSET \$\d+/);
  assert.deepEqual(pool.lastParams, [20, 40]);
});

test('GET /api/v1/queues/members: offset ujemny → 400 (walidacja zod)', async () => {
  const controller = new QueueMembersController(new QueueMembersQueryService(new FakePool()));
  const res = fakeRes();

  await controller.listMembers({ url: '/api/v1/queues/members?offset=-1' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});