import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnswerRateAlertsController } from '../src/rest/answer-rate-alerts-controller.js';
import { AnswerRateAlertsQueryService } from '../src/rest/answer-rate-alerts-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolerem alertów answer rate (reszta tras pozostaje nieaktywna). */
function restServerWithAnswerRateAlerts(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined,
    new AnswerRateAlertsController(new AnswerRateAlertsQueryService(pool)),
  );
}

test('GET /api/v1/reports/answer-rate-alerts zwraca alerty progowe (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([{ queue_name: 'sales', answered: 2, total: 5, answer_rate: 0.4 }]);
  const server = restServerWithAnswerRateAlerts(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/reports/answer-rate-alerts?threshold=0.5`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { answerRateAlerts: { queueName: string; answerRate: number }[] };
    assert.equal(payload.answerRateAlerts.length, 1);
    assert.equal(payload.answerRateAlerts[0]?.queueName, 'sales');
    assert.equal(payload.answerRateAlerts[0]?.answerRate, 0.4);
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL ILIKE (brak surowej interpolacji)', async () => {
  const pool = new FakePool([{ queue_name: 'sales', answered: 1, total: 2, answer_rate: 0.5 }]);
  const controller = new AnswerRateAlertsController(new AnswerRateAlertsQueryService(pool));
  const res = fakeRes();

  await controller.listAnswerRateAlerts({ url: '/api/v1/reports/answer-rate-alerts?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%sales%']);
});

test('threshold buduje HAVING z parametryzowaną wartością progu', async () => {
  const pool = new FakePool([{ queue_name: 'support', answered: 1, total: 4, answer_rate: 0.25 }]);
  const controller = new AnswerRateAlertsController(new AnswerRateAlertsQueryService(pool));
  const res = fakeRes();

  await controller.listAnswerRateAlerts({ url: '/api/v1/reports/answer-rate-alerts?threshold=0.8' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /HAVING CASE WHEN COUNT\(\*\) = 0 THEN 0 ELSE/);
  assert.match(pool.lastSql, /< \$1/);
  assert.deepEqual(pool.lastParams, [0.8]);
});

test('brak filtrów: alerty bez warunku WHERE/HAVING', async () => {
  const pool = new FakePool([{ queue_name: 'sales', answered: 2, total: 5, answer_rate: 0.4 }]);
  const controller = new AnswerRateAlertsController(new AnswerRateAlertsQueryService(pool));
  const res = fakeRes();

  await controller.listAnswerRateAlerts({ url: '/api/v1/reports/answer-rate-alerts' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, []);
  assert.ok(!pool.lastSql.includes('q.name ILIKE'));
  assert.ok(!pool.lastSql.includes('HAVING'));
});

test('pusty ciąg queue → 400; threshold spoza [0,1] → 400 (walidacja zod)', async () => {
  const controller = new AnswerRateAlertsController(new AnswerRateAlertsQueryService(new FakePool()));
  const resEmpty = fakeRes();
  await controller.listAnswerRateAlerts({ url: '/api/v1/reports/answer-rate-alerts?queue=' } as never, resEmpty as unknown as import('node:http').ServerResponse);
  assert.equal(resEmpty.statusCode, 400);

  const resThreshold = fakeRes();
  await controller.listAnswerRateAlerts({ url: '/api/v1/reports/answer-rate-alerts?threshold=2' } as never, resThreshold as unknown as import('node:http').ServerResponse);
  assert.equal(resThreshold.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą listą (best-effort, AGENTS.md)', async () => {
  const controller = new AnswerRateAlertsController(new AnswerRateAlertsQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listAnswerRateAlerts({ url: '/api/v1/reports/answer-rate-alerts' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { answerRateAlerts: unknown[] };
  assert.deepEqual(payload.answerRateAlerts, []);
});