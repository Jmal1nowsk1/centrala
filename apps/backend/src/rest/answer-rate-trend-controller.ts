import type { IncomingMessage, ServerResponse } from 'node:http';
import { answerRateTrendQuerySchema } from './validation.js';
import type { AnswerRateTrendQueryService } from './answer-rate-trend-query-service.js';

/**
 * Kontroler dziennego trendu wskaźnika odebrań (GET /api/v1/reports/answer-rate-trend) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta seria,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class AnswerRateTrendController {
  constructor(private readonly service: AnswerRateTrendQueryService) {}

  async listAnswerRateTrend(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = answerRateTrendQuerySchema.safeParse({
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
      points = await this.service.listAnswerRateTrend(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy pustą serię, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ answerRateTrend: points }));
  }
}