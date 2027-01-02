import type { IncomingMessage, ServerResponse } from 'node:http';
import { monthlyAnswerRateQuerySchema } from './validation.js';
import type { MonthlyAnswerRateQueryService } from './monthly-answer-rate-query-service.js';

/**
 * Kontroler miesięcznego trendu wskaźnika odebrań (GET /api/v1/reports/monthly-answer-rate) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta seria,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class MonthlyAnswerRateController {
  constructor(private readonly service: MonthlyAnswerRateQueryService) {}

  async listMonthlyAnswerRate(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = monthlyAnswerRateQuerySchema.safeParse({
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
      points = await this.service.listMonthlyAnswerRate(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy pustą serię, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ monthlyAnswerRate: points }));
  }
}