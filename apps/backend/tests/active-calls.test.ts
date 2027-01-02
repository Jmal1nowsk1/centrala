import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Application } from '../src/app/application.js';
import { ActiveCallsQueryService } from '../src/rest/active-calls-query-service.js';
import { ActiveCallsController } from '../src/rest/active-calls-controller.js';
import { RestServer } from '../src/rest/server.js';

/** Fake pool PG: przechwytuje SQL i zwraca zadane wiersze (testy kontraktu zapytania). */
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

function startServer(handler: (req: http.IncomingMessage, res: http.ServerResponse) => void): Promise<{ server: http.Server; port: number }> {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr !== null ? addr.port : 0;
      resolve({ server, port });
    });
  });
}

test('ActiveCallsQueryService: filtr kanału buduje ILIKE + limit', async () => {
  const pool = new FakePool();
  const service = new ActiveCallsQueryService(pool);
  await service.listActiveCalls({ channel: 'PJSIP/101', limit: 50 });
  assert.match(pool.lastSql, /channel ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%PJSIP/101%', 50]);
});

test('ActiveCallsQueryService: zapytanie tylko o niezakończone rozmowy (Started bez Ended)', async () => {
  const pool = new FakePool();
  const service = new ActiveCallsQueryService(pool);
  await service.listActiveCalls({ limit: 10 });
  assert.match(pool.lastSql, /DialStart/);
  assert.match(pool.lastSql, /DialEnd/);
  assert.match(pool.lastSql, /started_at IS NOT NULL/);
});

test('ActiveCallsController: zwraca listę aktywnych rozmów (HTTP 200)', async () => {
  const rows = [
    { unique_id: 'u1', channel: 'SIP/101-0001', started_at: new Date('2026-01-01T10:00:00Z'), ended_at: null },
  ];
  const controller = new ActiveCallsController(new ActiveCallsQueryService(new FakePool(rows)));
  const { server, port } = await startServer((req, res) => void controller.listActive(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/active`);
    assert.equal(res.status, 200);
    const payload = (await res.json()) as { calls: unknown[] };
    assert.equal(payload.calls.length, 1);
  } finally {
    server.close();
  }
});

test('ActiveCallsController: niepoprawny limit -> 400 validation_failed', async () => {
  const controller = new ActiveCallsController(new ActiveCallsQueryService(new FakePool()));
  const { server, port } = await startServer((req, res) => void controller.listActive(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/active?limit=abc`);
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'validation_failed');
  } finally {
    server.close();
  }
});

test('RestServer trasuje GET /api/v1/calls/active do ActiveCallsController', async () => {
  const rest = new RestServer(
    undefined as unknown as import('../src/rest/events-controller.js').EventsController,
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
    new ActiveCallsController(new ActiveCallsQueryService(new FakePool([{ unique_id: 'u1', channel: 'SIP/101-0001', started_at: new Date(), ended_at: null }]))),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/active`);
    assert.equal(res.status, 200);
    const payload = (await res.json()) as { calls: unknown[] };
    assert.equal(payload.calls.length, 1);
  } finally {
    server.close();
  }
});

test('Application: GET /api/v1/calls/active zwraca puste wyrazy bez bazy (degradacja, nie błąd)', async () => {
  const app = new Application({
    amiHost: '127.0.0.1',
    amiPort: 5038,
    amiUsername: 'backend',
    amiSecret: 'changeme',
    panelPort: 0,
    restPort: 0,
  });
  const server = await app.start();
  const addr = server.address();
  const base = `http://127.0.0.1:${typeof addr === 'object' && addr !== null ? addr.port : 0}`;
  try {
    const res = await fetch(`${base}/api/v1/calls/active`);
    assert.equal(res.status, 200);
    const payload = (await res.json()) as { calls: unknown[] };
    assert.deepEqual(payload.calls, []);
  } finally {
    await app.stop();
  }
});