import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WeeklyReportController } from '../src/rest/weekly-report-controller.js';
import { WeeklyReportQueryService } from '../src/rest/weekly-report-query-service.js';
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

/** Buduje RestServer z włączonym tylko kontrolerem tygodniowego podziału raportów (reszta tras pozostaje nieaktywna). */
function restServerWithWeeklyReport(pool: { query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }> }): RestServer {
  return new RestServer(
    new EventsController(new EventsQueryService(new FakePool())),
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    undefined, undefined, undefined, undefined, undefined, undefined, undefined,
    new WeeklyReportController(new WeeklyReportQueryService(pool)),
  );
}

test('GET /api/v1/reports/weekly zwraca tygodniowy podział statystyki (prawdziwy HTTP przez RestServer)', async () => {
  const pool = new FakePool([
    { week: '2026-44', answered: 3, abandoned: 1, other: 2, total: 6 },
    { week: '2026-45', answered: 0, abandoned: 0, other: 1, total: 1 },
  ]);
  const server = restServerWithWeeklyReport(pool);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');

  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/api/v1/reports/weekly`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { reports: Array<{ week: string; answered: number; abandoned: number; other: number; total: number }> };
    assert.equal(payload.reports.length, 2);
    assert.equal(payload.reports[0]?.week, '2026-44');
    assert.equal(payload.reports[0]?.answered, 3);
    assert.equal(payload.reports[0]?.total, 6);
    assert.equal(payload.reports[1]?.week, '2026-45');
  } finally {
    httpServer.close();
  }
});

test('filtr queue buduje parametryzowany SQL ILIKE (brak surowej interpolacji)', async () => {
  const pool = new FakePool([{ week: '2026-44', answered: 1, abandoned: 0, other: 0, total: 1 }]);
  const controller = new WeeklyReportController(new WeeklyReportQueryService(pool));
  const res = fakeRes();

  await controller.listWeeklyReports({ url: '/api/v1/reports/weekly?queue=sales' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.match(pool.lastSql, /q\.name ILIKE \$1/);
  assert.deepEqual(pool.lastParams, ['%sales%']);
});

test('brak filtrów: podział tygodniowy bez warunku WHERE', async () => {
  const pool = new FakePool([{ week: '2026-44', answered: 2, abandoned: 1, other: 1, total: 4 }]);
  const controller = new WeeklyReportController(new WeeklyReportQueryService(pool));
  const res = fakeRes();

  await controller.listWeeklyReports({ url: '/api/v1/reports/weekly' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(pool.lastParams, []);
  assert.ok(!pool.lastSql.includes('q.name ILIKE'));
  assert.ok(!pool.lastSql.includes('occurred_at >='));
});

test('pusty ciąg queue → 400 (walidacja zod)', async () => {
  const controller = new WeeklyReportController(new WeeklyReportQueryService(new FakePool()));
  const res = fakeRes();

  await controller.listWeeklyReports({ url: '/api/v1/reports/weekly?queue=' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 400);
});

test('awaria bazy nie przerywa: 200 z pustą listą (best-effort, AGENTS.md)', async () => {
  const controller = new WeeklyReportController(new WeeklyReportQueryService(new ThrowingPool()));
  const res = fakeRes();

  await controller.listWeeklyReports({ url: '/api/v1/reports/weekly' } as never, res as unknown as import('node:http').ServerResponse);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body) as { reports: unknown[] };
  assert.deepEqual(payload.reports, []);
});