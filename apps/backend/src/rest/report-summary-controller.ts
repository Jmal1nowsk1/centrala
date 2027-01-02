import type { IncomingMessage, ServerResponse } from 'node:http';
import { reportSummaryQuerySchema } from './validation.js';
import type { ReportSummaryQueryService } from './report-summary-query-service.js';

/**
 * Kontroler zbiorczej statystyki raportów (GET /api/v1/reports/summary) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako zera,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class ReportSummaryController {
  constructor(private readonly service: ReportSummaryQueryService) {}

  async summary(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = reportSummaryQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
      from: url.searchParams.get('from') ?? undefined,
      to: url.searchParams.get('to') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    let summary = { answered: 0, abandoned: 0, other: 0, total: 0 };
    try {
      summary = await this.service.getSummary(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy zera, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ summary }));
  }
}