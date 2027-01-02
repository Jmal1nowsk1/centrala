import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MonthlyAnswerRateController } from '../src/rest/monthly-answer-rate-controller.js';
import { MonthlyAnswerRateQueryService } from '../src/rest/monthly-answer-rate-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolorem miesięcznego answer rate (reszta tras pozostaje nieaktywna). */
function restServerWithMonthlyAnswerRate(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined,
    new MonthlyAnswerRateController(new MonthlyAnswerRateQueryService(pool)),
  );
}

test('GET /api/v1/reports/monthly-answer-rate zwraca miesięczny szereg wskaźnika odebrań (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([
    { month: '2026-11', answered: 3, total: 6, answer_rate: 0.5 },
    { month: '2026-12', answered: 0, total: 1, answer_rate: 0 },
  ]);
  const server = restServerWithMonthlyAnswerRate(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/reports/monthly-answer-rate`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { monthlyAnswerRate: Array<{ month: string; answered: number; total: number; answerRate: number }> };
    assert.equal(payload.monthlyAnswerRate.length, 2);
    assert.equal(payload.monthlyAnswerRate[0]?.month, '2026-11');
    assert.equal(payload.monthlyAnswerRate[0]?.answerRate, 0.5);
    assert.equal(payload.monthlyAnswerRate[1]?.month, '2026-12');
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL ILIKE (brak surowej interpolacji)', async () => {
  const pool = new FakePool([{ month: '2026-11', answered: 1, total: 2, answer_rate: 0.5 }]);
  const controller = new MonthlyAnswerRateController(new MonthlyAnswerRateQueryService(pool));
  const res = fakeRes();

  await controller.listMonthlyAnswerRate({ url: '/api/v1/reports/monthly-answer-rate?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%sales%']);
});

test('parametry from/to budują warunek zakresu zapytania (GROUP BY month)', async () => {
  const pool = new FakePool([{ month: '2026-12', answered: 2, total: 4, answer_rate: 0.5 }]);
  const controller = new MonthlyAnswerRateController(new MonthlyAnswerRateQueryService(pool));
  const res = fakeRes();

  await controller.listMonthlyAnswerRate({ url: '/api/v1/reports/monthly-answer-rate?from=2026-11-01T00:00:00Z&to=2026-12-31T23:59:59Z' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /GROUP BY month ORDER BY month/);
  assert.deepEqual(pool.lastParams, ['2026-11-01T00:00:00Z', '2026-12-31T23:59:59Z']);
});

test('brak filtrów: szereg miesięczny bez warunku WHERE', async () => {
  const pool = new FakePool([{ month: '2026-11', answered: 2, total: 4, answer_rate: 0.5 }]);
  const controller = new MonthlyAnswerRateController(new MonthlyAnswerRateQueryService(pool));
  const res = fakeRes();

  await controller.listMonthlyAnswerRate({ url: '/api/v1/reports/monthly-answer-rate' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, []);
  assert.ok(!pool.lastSql.includes('q.name ILIKE'));
});

test('pusty ciąg queue → 400; from w złym formacie → 400 (walidacja zod)', async () => {
  const controller = new MonthlyAnswerRateController(new MonthlyAnswerRateQueryService(new FakePool()));
  const resEmpty = fakeRes();
  await controller.listMonthlyAnswerRate({ url: '/api/v1/reports/monthly-answer-rate?queue=' } as never, resEmpty as unknown as import('node:http').ServerResponse);
  assert.equal(resEmpty.statusCode, 400);

  const resFrom = fakeRes();
  await controller.listMonthlyAnswerRate({ url: '/api/v1/reports/monthly-answer-rate?from=not-a-date' } as never, resFrom as unknown as import('node:http').ServerResponse);
  assert.equal(resFrom.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą serią (best-effort, AGENTS.md)', async () => {
  const controller = new MonthlyAnswerRateController(new MonthlyAnswerRateQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listMonthlyAnswerRate({ url: '/api/v1/reports/monthly-answer-rate' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { monthlyAnswerRate: unknown[] };
  assert.deepEqual(payload.monthlyAnswerRate, []);
});