import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { RemoveQueueMemberService } from '../src/queues/remove-queue-member-service.js';
import { RemoveQueueMemberController } from '../src/rest/remove-queue-member-controller.js';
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

function controllerWithPool(pool: unknown): RemoveQueueMemberController {
  return new RemoveQueueMemberController(
    new RemoveQueueMemberService(pool as ConstructorParameters<typeof RemoveQueueMemberService>[0]),
  );
}

test('RemoveQueueMemberService: znana kolejka → DELETE z queue_members (parametryzowany SQL)', async () => {
  const pool = new FakePool([{ id: 7 }], 1);
  const result = await new RemoveQueueMemberService(pool).removeMember({ queue: 'callcenter-queue', endpoint: 'PJSIP/103' });
  assert.equal(result.ok, true);
  assert.equal(result.queue, 'callcenter-queue');
  assert.match(pool.lastSql, /DELETE FROM queue_members/);
  assert.deepEqual(pool.lastParams.map(String), ['7', 'PJSIP/103']);
});

test('RemoveQueueMemberService: nieznana kolejka → ok:false (queue_not_found), bez DELETE', async () => {
  const service = new RemoveQueueMemberService(new FakePool([], 0));
  const result = await service.removeMember({ queue: 'ghost', endpoint: 'PJSIP/101' });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'queue_not_found');
});

test('RemoveQueueMemberService: brak membera → ok:false (member_not_found), gdy rowCount=0', async () => {
  const result = await new RemoveQueueMemberService(new FakePool([{ id: 7 }], 0))
    .removeMember({ queue: 'callcenter-queue', endpoint: 'PJSIP/999' });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'member_not_found');
});

test('RemoveQueueMemberService: awaria zapisu → ok:false, wyjątek nie wychodzi (AGENTS.md)', async () => {
  const result = await new RemoveQueueMemberService(new ThrowingPool()).removeMember({ queue: 'x', endpoint: 'PJSIP/101' });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'delete_failed');
});

test('POST /api/v1/queues/members/remove przez prawdziwy HTTP → 200 {ok:true}', async () => {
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
    new RemoveQueueMemberController(new RemoveQueueMemberService(new FakePool([{ id: 3 }], 1))),
  );
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/queues/members/remove`, {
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

test('POST /api/v1/queues/members/remove: brak endpoint → 400 validation_failed (zod)', async () => {
  const res = fakeRes();
  await controllerWithPool(new FakePool([{ id: 1 }], 1))
    .removeMember(fakeReq('/api/v1/queues/members/remove', JSON.stringify({ queue: 'callcenter-queue' })) as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /validation_failed/);
});

test('POST /api/v1/queues/members/remove: niepoprawny JSON → 400 invalid_json', async () => {
  const controller = new RemoveQueueMemberController(
    new RemoveQueueMemberService(new FakePool([{ id: 1 }], 1)),
  );
  const res = fakeRes();
  const req = fakeReq('/api/v1/queues/members/remove', '{not json');

  await controller.removeMember(req, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /invalid_json/);
});