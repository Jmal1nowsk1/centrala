import type { IncomingMessage, ServerResponse } from 'node:http';
import { monthlyAbandonRateQuerySchema } from './validation.js';
import type { MonthlyAbandonRateQueryService } from './monthly-abandon-rate-query-service.js';

/**
 * Kontroler miesięcznego trendu wskaźnika porzuceń (GET /api/v1/reports/monthly-abandon-rate) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta seria,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class MonthlyAbandonRateController {
  constructor(private readonly service: MonthlyAbandonRateQueryService) {}

  async listMonthlyAbandonRate(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = monthlyAbandonRateQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
      from: url.searchParams.get('from') ?? undefined,
      to: url.searchParams.get('to') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    let points: unknown[] = [];
    try {
      points = await this.service.listMonthlyAbandonRate(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy pustą serię, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ monthlyAbandonRate: points }));
  }
}