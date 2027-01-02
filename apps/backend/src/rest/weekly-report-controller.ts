import type { IncomingMessage, ServerResponse } from 'node:http';
import { weeklyReportQuerySchema } from './validation.js';
import type { WeeklyReportQueryService } from './weekly-report-query-service.js';

/**
 * Kontroler tygodniowego podziału statystyki raportów (GET /api/v1/reports/weekly) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class WeeklyReportController {
  constructor(private readonly service: WeeklyReportQueryService) {}

  async listWeeklyReports(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = weeklyReportQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
      from: url.searchParams.get('from') ?? undefined,
      to: url.searchParams.get('to') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    let rows: unknown[] = [];
    try {
      rows = await this.service.listWeeklyReports(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy pustą listę, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ reports: rows }));
  }
}