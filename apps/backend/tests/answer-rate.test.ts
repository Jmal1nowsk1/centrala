import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnswerRateController } from '../src/rest/answer-rate-controller.js';
import { AnswerRateQueryService } from '../src/rest/answer-rate-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolerem wskaźnika odebrań (reszta tras pozostaje nieaktywna). */
function restServerWithAnswerRate(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined,
    new AnswerRateController(new AnswerRateQueryService(pool)),
  );
}

test('GET /api/v1/reports/answer-rate zwraca wskaźnik odebrań (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([{ answered: 3, abandoned: 1, other: 1, total: 5 }]);
  const server = restServerWithAnswerRate(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/reports/answer-rate`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { answerRate: { answered: number; total: number; answerRate: number } };
    assert.equal(payload.answerRate.answered, 3);
    assert.equal(payload.answerRate.total, 5);
    assert.equal(payload.answerRate.answerRate, 0.6);
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL ILIKE (brak surowej interpolacji)', async () => {
  const pool = new FakePool([{ answered: 1, abandoned: 0, other: 0, total: 1 }]);
  const controller = new AnswerRateController(new AnswerRateQueryService(pool));
  const res = fakeRes();

  await controller.getAnswerRate({ url: '/api/v1/reports/answer-rate?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%sales%']);
});

test('brak filtrów: answer rate bez warunku WHERE', async () => {
  const pool = new FakePool([{ answered: 2, abandoned: 1, other: 1, total: 4 }]);
  const controller = new AnswerRateController(new AnswerRateQueryService(pool));
  const res = fakeRes();

  await controller.getAnswerRate({ url: '/api/v1/reports/answer-rate' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, []);
  assert.ok(!pool.lastSql.includes('q.name ILIKE'));
  assert.ok(!pool.lastSql.includes('occurred_at >='));
});

test('pusty ciąg queue → 400 (walidacja zod)', async () => {
  const controller = new AnswerRateController(new AnswerRateQueryService(new FakePool()));
  const res = fakeRes();

  await controller.getAnswerRate({ url: '/api/v1/reports/answer-rate?queue=' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z zerowymi licznikami (best-effort, AGENTS.md)', async () => {
  const controller = new AnswerRateController(new AnswerRateQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.getAnswerRate({ url: '/api/v1/reports/answer-rate' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { answerRate: { answerRate: number } };
  assert.equal(payload.answerRate.answerRate, 0);
});