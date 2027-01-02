import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { AddQueueMemberService } from '../src/queues/add-queue-member-service.js';
import { AddQueueMemberController } from '../src/rest/add-queue-member-controller.js';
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

function controllerWithPool(pool: unknown): AddQueueMemberController {
  return new AddQueueMemberController(
    new AddQueueMemberService(pool as ConstructorParameters<typeof AddQueueMemberService>[0]),
  );
}

test('AddQueueMemberService: znana kolejka → INSERT do queue_members (parametryzowany SQL, paused domyślnie false)', async () => {
  const pool = new FakePool([{ id: 7 }]);
  const result = await new AddQueueMemberService(pool).addMember({ queue: 'callcenter-queue', endpoint: 'PJSIP/103' });
  assert.equal(result.ok, true);
  assert.equal(result.queue, 'callcenter-queue');
  assert.match(pool.lastSql, /INSERT INTO queue_members \(queue_id, endpoint, paused\)/);
  assert.deepEqual(pool.lastParams.map(String), ['7', 'PJSIP/103', 'false']);
});

test('AddQueueMemberService: paused:true → kolumna paused dostaje true (flaga wstrzymania, iteracja 35)', async () => {
  const pool = new FakePool([{ id: 7 }]);
  const result = await new AddQueueMemberService(pool).addMember({ queue: 'callcenter-queue', endpoint: 'PJSIP/103', paused: true });
  assert.equal(result.ok, true);
  assert.equal(pool.lastParams[2], true);
});

test('AddQueueMemberService: nieznana kolejka → ok:false (queue_not_found), bez insertu', async () => {
  const service = new AddQueueMemberService(new FakePool([]));
  const result = await service.addMember({ queue: 'ghost', endpoint: 'PJSIP/101' });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'queue_not_found');
});

test('AddQueueMemberService: awaria zapisu → ok:false, wyjątek nie wychodzi (AGENTS.md)', async () => {
  const result = await new AddQueueMemberService(new ThrowingPool()).addMember({ queue: 'x', endpoint: 'PJSIP/101' });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'insert_failed');
});

test('POST /api/v1/queues/members przez prawdziwy HTTP → 200 {ok:true}', async () => {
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
    new AddQueueMemberController(new AddQueueMemberService(new FakePool([{ id: 3 }]))),
  );
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queue: 'callcenter-queue', endpoint: 'PJSIP/104' }),
    });
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { ok: boolean };
    assert.equal(payload.ok, true);
  } finally {
    httpServer.close();
  }
});

test('POST /api/v1/queues/members: brak endpoint → 400 validation_failed (zod)', async () => {
  const res = fakeRes();
  await controllerWithPool(new FakePool([{ id: 1 }]))
    .addMember(fakeReq('/api/v1/queues/members', JSON.stringify({ queue: 'callcenter-queue' })) as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /validation_failed/);
});

test('POST /api/v1/queues/members: niepoprawny JSON → 400 invalid_json', async () => {
  const controller = new AddQueueMemberController(
    new AddQueueMemberService(new FakePool([{ id: 1 }])),
  );
  const res = fakeRes();
  const req = fakeReq('/api/v1/queues/members', '{not json');

  await controller.addMember(req, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /invalid_json/);
});