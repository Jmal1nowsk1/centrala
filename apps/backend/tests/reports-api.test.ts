import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { ReportsQueryService } from '../src/rest/reports-query-service.js';
import { ReportsController } from '../src/rest/reports-controller.js';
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

function mockReq(url: string): IncomingMessage {
  return { url } as IncomingMessage;
}

function mockRes(): ServerResponse & { statusCode: number; body: string } {
  const res = {
    statusCode: 200,
    body: '',
    writeHead(code: number): void { res.statusCode = code; },
    end(chunk?: string): void { if (chunk !== undefined) res.body += chunk; },
  };
  return res as unknown as ServerResponse & { statusCode: number; body: string };
}

test('REST: GET /api/v1/reports/queues zwraca raporty (prawdziwy HTTP)', async () => {
  const pool = new FakePool([
    { queueId: 1, queueName: 'callcenter-queue', answered: 3, abandoned: 1, other: 0, total: 4 },
  ]);
  const service = new ReportsQueryService(pool);
  const controller = new ReportsController(service);
  const server = new RestServer(new EventsController(new EventsQueryService(new FakePool())), undefined, controller);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/reports/queues`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { reports: unknown[] };
    assert.equal(payload.reports.length, 1);
  } finally {
    httpServer.close();
  }
});

test('REST: raporty — nieznany outcome → 400 (walidacja)', async () => {
  const controller = new ReportsController(new ReportsQueryService(new FakePool()));
  const res = mockRes();

  await controller.list(mockReq('/api/v1/reports/queues?outcome=bogus'), res as unknown as ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('REST: raporty — filtr queue buduje poprawny SQL ILIKE', async () => {
  const pool = new FakePool();
  const controller = new ReportsController(new ReportsQueryService(pool));
  const res = mockRes();

  await controller.list(mockReq('/api/v1/reports/queues?queue=callcenter'), res as unknown as ServerResponse);
  assert.match(pool.lastSql, /q\.name ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%callcenter%']);
});

test('REST: raporty — agregacja answered/abandoned/other w SQL', async () => {
  const pool = new FakePool();
  const controller = new ReportsController(new ReportsQueryService(pool));
  const res = mockRes();

  await controller.list(mockReq('/api/v1/reports/queues'), res as unknown as ServerResponse);
  assert.match(pool.lastSql, /COUNT\(\*\) FILTER \(WHERE r\.outcome = 'answered'\)/);
  assert.match(pool.lastSql, /COUNT\(\*\) FILTER \(WHERE r\.outcome = 'abandoned'\)/);
  assert.match(pool.lastSql, /COUNT\(\*\) FILTER \(WHERE r\.outcome = 'other'\)/);
});