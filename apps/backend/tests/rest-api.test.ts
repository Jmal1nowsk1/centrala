import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { EventsQueryService } from '../src/rest/events-query-service.js';
import { EventsController } from '../src/rest/events-controller.js';
import { RestServer } from '../src/rest/server.js';

interface FakePoolResult {
  rows: unknown[];
}

class FakePool {
  public lastSql = '';
  public lastParams: unknown[] = [];

  constructor(private readonly rows: unknown[] = []) {}

  async query(sql: string, params: unknown[]): Promise<FakePoolResult> {
    this.lastSql = sql;
    this.lastParams = params;
    return { rows: this.rows };
  }
}

function mockReq(url: string): IncomingMessage {
  return { url } as IncomingMessage;
}

function mockRes(): ServerResponse & { statusCode: number; body: string; headers: Record<string, string> } {
  const res = {
    statusCode: 200,
    body: '',
    headers: {} as Record<string, string>,
    writeHead(code: number, headers?: Record<string, string>): void {
      this.statusCode = code;
      if (headers) this.headers = headers;
    },
    end(chunk?: string): void {
      if (chunk !== undefined) this.body += chunk;
    },
  };
  return res as unknown as ServerResponse & { statusCode: number; body: string; headers: Record<string, string> };
}

test('REST: GET /api/v1/events zwraca zdarzenia (prawdziwy HTTP)', async () => {
  const pool = new FakePool([
    { id: 1, event: 'DIAL_START', unique_id: 'u1', channel: 'SIP/101-0001', received_at: new Date('2026-01-01T10:00:00Z') },
  ]);
  const service = new EventsQueryService(pool);
  const controller = new EventsController(service);
  const server = new RestServer(controller);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/events`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { events: unknown[] };
    assert.equal(payload.events.length, 1);
  } finally {
    httpServer.close();
  }
});

test('REST: walidacja limit odrzuca wartość < 1 (400)', async () => {
  const service = new EventsQueryService(new FakePool());
  const controller = new EventsController(service);
  const res = mockRes();
  await controller.list(mockReq('/api/v1/events?limit=0'), res as unknown as ServerResponse);
  assert.equal(res.statusCode, 400);
  const payload = JSON.parse(res.body) as { error: string };
  assert.equal(payload.error, 'validation_failed');
});

test('REST: filtr event i channel budują poprawny SQL', async () => {
  const pool = new FakePool();
  const service = new EventsQueryService(pool);
  const controller = new EventsController(service);
  const res = mockRes();
  await controller.list(mockReq('/api/v1/events?event=DIAL_START&channel=SIP/101'), res as unknown as ServerResponse);
  assert.match(pool.lastSql, /event = \$1/);
  assert.match(pool.lastSql, /headers->>'Channel' ILIKE \$2/);
  assert.deepEqual(pool.lastParams, ['DIAL_START', '%SIP/101%', 50]);
});

test('REST: RestServer → 404 dla nieznanej ścieżki (prawdziwy HTTP)', async () => {
  const controller = new EventsController(new EventsQueryService(new FakePool()));
  const server = new RestServer(controller);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');
  const port = addr.port;

  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/nope`);
    assert.equal(response.status, 404);
  } finally {
    httpServer.close();
  }
});