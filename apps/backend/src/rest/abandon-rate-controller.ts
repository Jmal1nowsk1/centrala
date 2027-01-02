import type { IncomingMessage, ServerResponse } from 'node:http';
import { abandonRateQuerySchema } from './validation.js';
import type { AbandonRateQueryService } from './abandon-rate-query-service.js';

/**
 * Kontroler statystyki wskaźnika porzuceń (GET /api/v1/reports/abandon-rate) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako zerowe liczniki,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class AbandonRateController {
  constructor(private readonly service: AbandonRateQueryService) {}

  async getAbandonRate(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = abandonRateQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
      from: url.searchParams.get('from') ?? undefined,
      to: url.searchParams.get('to') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    let report = { answered: 0, abandoned: 0, other: 0, total: 0, abandonRate: 0 };
    try {
      report = await this.service.getAbandonRate(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy zerowe liczniki, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ abandonRate: report }));
  }
}