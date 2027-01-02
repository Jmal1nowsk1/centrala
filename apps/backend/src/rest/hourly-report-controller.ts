import type { IncomingMessage, ServerResponse } from 'node:http';
import { hourlyReportQuerySchema } from './validation.js';
import type { HourlyReportQueryService } from './hourly-report-query-service.js';

/**
 * Kontroler godzinnego podziału statystyki raportów (GET /api/v1/reports/hourly) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class HourlyReportController {
  constructor(private readonly service: HourlyReportQueryService) {}

  async listHourlyReports(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = hourlyReportQuerySchema.safeParse({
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
      rows = await this.service.listHourlyReports(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy pustą listę, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ reports: rows }));
  }
}