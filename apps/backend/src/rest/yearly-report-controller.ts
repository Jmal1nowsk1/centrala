import type { IncomingMessage, ServerResponse } from 'node:http';
import { yearlyReportQuerySchema } from './validation.js';
import type { YearlyReportQueryService } from './yearly-report-query-service.js';

/**
 * Kontroler rocznego podziału statystyki raportów (GET /api/v1/reports/yearly) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class YearlyReportController {
  constructor(private readonly service: YearlyReportQueryService) {}

  async listYearlyReports(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = yearlyReportQuerySchema.safeParse({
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
      rows = await this.service.listYearlyReports(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy pustą listę, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ reports: rows }));
  }
}