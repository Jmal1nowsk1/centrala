import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { PauseQueueMemberService } from '../src/queues/pause-queue-member-service.js';
import { PauseQueueMemberController } from '../src/rest/pause-queue-member-controller.js';
import { RestServer } from '../src/rest/server.js';
import { EventsQueryService } from '../src/rest/events-query-service.js';
import { EventsController } from '../src/rest/events-controller.js';

class FakePool {
  public lastSql = '';
  public lastParams: unknown[] = [];

  constructor(
    private readonly rows: unknown[] = [],
    private readonly rowCount: number = 1,
  ) {}

  async query(sql: string, params: unknown[]): Promise<{ rows: unknown[]; rowCount: number }> {
    this.lastSql = sql;
    this.lastParams = params;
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

function controllerWithPool(pool: unknown): PauseQueueMemberController {
  return new PauseQueueMemberController(
    new PauseQueueMemberService(pool as ConstructorParameters<typeof PauseQueueMemberService>[0]),
  );
}

test('PauseQueueMemberService: znana kolejka → UPDATE queue_members.paused (parametryzowany SQL)', async () => {
  const pool = new FakePool([{ id: 7 }], 1);
  const result = await new PauseQueueMemberService(pool).setMemberPaused({ queue: 'callcenter-queue', endpoint: 'PJSIP/103', paused: true });
  assert.equal(result.ok, true);
  assert.equal(result.paused, true);
  assert.match(pool.lastSql, /UPDATE queue_members SET paused/);
  assert.deepEqual(pool.lastParams.map(String), ['7', 'PJSIP/103', 'true']);
});

test('PauseQueueMemberService: paused:false → kolumna paused dostaje false (wznowienie, iteracja 36)', async () => {
  const pool = new FakePool([{ id: 7 }], 1);
  const result = await new PauseQueueMemberService(pool).setMemberPaused({ queue: 'callcenter-queue', endpoint: 'PJSIP/103', paused: false });
  assert.equal(result.ok, true);
  assert.equal(result.paused, false);
  assert.equal(pool.lastParams[2], false);
});

test('PauseQueueMemberService: nieznana kolejka → ok:false (queue_not_found), bez UPDATE', async () => {
  const service = new PauseQueueMemberService(new FakePool([], 0));
  const result = await service.setMemberPaused({ queue: 'ghost', endpoint: 'PJSIP/101', paused: true });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'queue_not_found');
});

test('PauseQueueMemberService: brak membera → ok:false (member_not_found), gdy rowCount=0', async () => {
  const result = await new PauseQueueMemberService(new FakePool([{ id: 7 }], 0))
    .setMemberPaused({ queue: 'callcenter-queue', endpoint: 'PJSIP/999', paused: true });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'member_not_found');
});

test('PauseQueueMemberService: awaria zapisu → ok:false, wyjątek nie wychodzi (AGENTS.md)', async () => {
  const result = await new PauseQueueMemberService(new ThrowingPool())
    .setMemberPaused({ queue: 'x', endpoint: 'PJSIP/101', paused: true });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'update_failed');
});

test('POST /api/v1/queues/members/pause przez prawdziwy HTTP → 200 {ok:true}', async () => {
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
    undefined,
    new PauseQueueMemberController(new PauseQueueMemberService(new FakePool([{ id: 3 }], 1))),
  );
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues/members/pause`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queue: 'callcenter-queue', endpoint: 'PJSIP/104', paused: true }),
    });
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { ok: boolean };
    assert.equal(payload.ok, true);
  } finally {
    httpServer.close();
  }
});

test('POST /api/v1/queues/members/pause: brak paused → 400 validation_failed (zod)', async () => {
  const res = fakeRes();
  await controllerWithPool(new FakePool([{ id: 1 }], 1))
    .setMemberPaused(fakeReq('/api/v1/queues/members/pause', JSON.stringify({ queue: 'callcenter-queue' })) as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /validation_failed/);
});

test('POST /api/v1/queues/members/pause: niepoprawny JSON → 400 invalid_json', async () => {
  const controller = new PauseQueueMemberController(
    new PauseQueueMemberService(new FakePool([{ id: 1 }], 1)),
  );
  const res = fakeRes();
  const req = fakeReq('/api/v1/queues/members/pause', '{not json');

  await controller.setMemberPaused(req, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
assert.match(res.body, /invalid_json/);
});