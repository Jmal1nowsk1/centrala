import type { IncomingMessage, ServerResponse } from 'node:http';
import { dayOfWeekReportQuerySchema } from './validation.js';
import type { DayOfWeekReportQueryService } from './day-of-week-report-query-service.js';

/**
 * Kontroler podziału statystyki raportów według dnia tygodnia (GET /api/v1/reports/day-of-week) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class DayOfWeekReportController {
  constructor(private readonly service: DayOfWeekReportQueryService) {}

  async listDayOfWeekReports(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = dayOfWeekReportQuerySchema.safeParse({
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
      rows = await this.service.listDayOfWeekReports(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy pustą listę, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ reports: rows }));
  }
}