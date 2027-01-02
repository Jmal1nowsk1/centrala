import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AbandonRateTrendController } from '../src/rest/abandon-rate-trend-controller.js';
import { AbandonRateTrendQueryService } from '../src/rest/abandon-rate-trend-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolorem trendu abandon rate (reszta tras pozostaje nieaktywna). */
function restServerWithAbandonRateTrend(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined,
    new AbandonRateTrendController(new AbandonRateTrendQueryService(pool)),
  );
}

test('GET /api/v1/reports/abandon-rate-trend zwraca dzienny trend (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([{ day: '2026-01-02', abandoned: 1, total: 5, abandon_rate: 0.2 }]);
  const server = restServerWithAbandonRateTrend(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/reports/abandon-rate-trend`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { abandonRateTrend: { day: string; abandonRate: number }[] };
    assert.equal(payload.abandonRateTrend.length, 1);
    assert.equal(payload.abandonRateTrend[0]?.day, '2026-01-02');
    assert.equal(payload.abandonRateTrend[0]?.abandonRate, 0.2);
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL ILIKE (brak surowej interpolacji)', async () => {
  const pool = new FakePool([{ day: '2026-01-02', abandoned: 1, total: 2, abandon_rate: 0.5 }]);
  const controller = new AbandonRateTrendController(new AbandonRateTrendQueryService(pool));
  const res = fakeRes();

  await controller.listAbandonRateTrend({ url: '/api/v1/reports/abandon-rate-trend?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%sales%']);
});

test('parametry from/to budują warunek zakresu zapytania (GROUP BY day)', async () => {
  const pool = new FakePool([{ day: '2026-01-03', abandoned: 2, total: 4, abandon_rate: 0.5 }]);
  const controller = new AbandonRateTrendController(new AbandonRateTrendQueryService(pool));
  const res = fakeRes();

  await controller.listAbandonRateTrend({ url: '/api/v1/reports/abandon-rate-trend?from=2026-01-01T00:00:00Z&to=2026-01-04T00:00:00Z' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /GROUP BY day ORDER BY day/);
  assert.deepEqual(pool.lastParams, ['2026-01-01T00:00:00Z', '2026-01-04T00:00:00Z']);
});

test('brak filtrów: szereg bez warunku WHERE', async () => {
  const pool = new FakePool([{ day: '2026-01-02', abandoned: 1, total: 5, abandon_rate: 0.2 }]);
  const controller = new AbandonRateTrendController(new AbandonRateTrendQueryService(pool));
  const res = fakeRes();

  await controller.listAbandonRateTrend({ url: '/api/v1/reports/abandon-rate-trend' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, []);
  assert.ok(!pool.lastSql.includes('q.name ILIKE'));
});

test('pusty ciąg queue → 400; from w złym formacie → 400 (walidacja zod)', async () => {
  const controller = new AbandonRateTrendController(new AbandonRateTrendQueryService(new FakePool()));
  const resEmpty = fakeRes();
  await controller.listAbandonRateTrend({ url: '/api/v1/reports/abandon-rate-trend?queue=' } as never, resEmpty as unknown as import('node:http').ServerResponse);
  assert.equal(resEmpty.statusCode, 400);

  const resFrom = fakeRes();
  await controller.listAbandonRateTrend({ url: '/api/v1/reports/abandon-rate-trend?from=not-a-date' } as never, resFrom as unknown as import('node:http').ServerResponse);
  assert.equal(resFrom.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą serią (best-effort, AGENTS.md)', async () => {
  const controller = new AbandonRateTrendController(new AbandonRateTrendQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listAbandonRateTrend({ url: '/api/v1/reports/abandon-rate-trend' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { abandonRateTrend: unknown[] };
  assert.deepEqual(payload.abandonRateTrend, []);
});