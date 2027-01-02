import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MonthlyAbandonRateController } from '../src/rest/monthly-abandon-rate-controller.js';
import { MonthlyAbandonRateQueryService } from '../src/rest/monthly-abandon-rate-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolorem miesięcznego abandon rate (reszta tras pozostaje nieaktywna). */
function restServerWithMonthlyAbandonRate(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined,
    new MonthlyAbandonRateController(new MonthlyAbandonRateQueryService(pool)),
  );
}

test('GET /api/v1/reports/monthly-abandon-rate zwraca miesięczny szereg wskaźnika porzuceń (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([
    { month: '2026-11', abandoned: 3, total: 6, abandon_rate: 0.5 },
    { month: '2026-12', abandoned: 0, total: 1, abandon_rate: 0 },
  ]);
  const server = restServerWithMonthlyAbandonRate(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/reports/monthly-abandon-rate`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { monthlyAbandonRate: Array<{ month: string; abandoned: number; total: number; abandonRate: number }> };
    assert.equal(payload.monthlyAbandonRate.length, 2);
    assert.equal(payload.monthlyAbandonRate[0]?.month, '2026-11');
    assert.equal(payload.monthlyAbandonRate[0]?.abandonRate, 0.5);
    assert.equal(payload.monthlyAbandonRate[1]?.month, '2026-12');
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL ILIKE (brak surowej interpolacji)', async () => {
  const pool = new FakePool([{ month: '2026-11', abandoned: 1, total: 2, abandon_rate: 0.5 }]);
  const controller = new MonthlyAbandonRateController(new MonthlyAbandonRateQueryService(pool));
  const res = fakeRes();

  await controller.listMonthlyAbandonRate({ url: '/api/v1/reports/monthly-abandon-rate?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%sales%']);
});

test('parametry from/to budują warunek zakresu zapytania (GROUP BY month)', async () => {
  const pool = new FakePool([{ month: '2026-12', abandoned: 2, total: 4, abandon_rate: 0.5 }]);
  const controller = new MonthlyAbandonRateController(new MonthlyAbandonRateQueryService(pool));
  const res = fakeRes();

  await controller.listMonthlyAbandonRate({ url: '/api/v1/reports/monthly-abandon-rate?from=2026-11-01T00:00:00Z&to=2026-12-31T23:59:59Z' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /GROUP BY month ORDER BY month/);
  assert.deepEqual(pool.lastParams, ['2026-11-01T00:00:00Z', '2026-12-31T23:59:59Z']);
});

test('brak filtrów: szereg miesięczny bez warunku WHERE', async () => {
  const pool = new FakePool([{ month: '2026-11', abandoned: 2, total: 4, abandon_rate: 0.5 }]);
  const controller = new MonthlyAbandonRateController(new MonthlyAbandonRateQueryService(pool));
  const res = fakeRes();

  await controller.listMonthlyAbandonRate({ url: '/api/v1/reports/monthly-abandon-rate' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, []);
  assert.ok(!pool.lastSql.includes('q.name ILIKE'));
});

test('pusty ciąg queue → 400; from w złym formacie → 400 (walidacja zod)', async () => {
  const controller = new MonthlyAbandonRateController(new MonthlyAbandonRateQueryService(new FakePool()));
  const resEmpty = fakeRes();
  await controller.listMonthlyAbandonRate({ url: '/api/v1/reports/monthly-abandon-rate?queue=' } as never, resEmpty as unknown as import('node:http').ServerResponse);
  assert.equal(resEmpty.statusCode, 400);

  const resFrom = fakeRes();
  await controller.listMonthlyAbandonRate({ url: '/api/v1/reports/monthly-abandon-rate?from=not-a-date' } as never, resFrom as unknown as import('node:http').ServerResponse);
  assert.equal(resFrom.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą serią (best-effort, AGENTS.md)', async () => {
  const controller = new MonthlyAbandonRateController(new MonthlyAbandonRateQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listMonthlyAbandonRate({ url: '/api/v1/reports/monthly-abandon-rate' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { monthlyAbandonRate: unknown[] };
  assert.deepEqual(payload.monthlyAbandonRate, []);
});