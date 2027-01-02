import type { IncomingMessage, ServerResponse } from 'node:http';
import { abandonedCallsQuerySchema } from './validation.js';
import type { AbandonedCallsQueryService } from './abandoned-calls-query-service.js';

/**
 * Kontroler szczegółowych porzuconych rozmów (GET /api/v1/reports/abandoned-calls) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class AbandonedCallsController {
  constructor(private readonly service: AbandonedCallsQueryService) {}

  async listAbandonedCalls(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = abandonedCallsQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
      from: url.searchParams.get('from') ?? undefined,
      to: url.searchParams.get('to') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    let rows: unknown[];
    try {
      rows = await this.service.listAbandonedCalls(parsed.data);
    } catch {
      rows = [];
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ calls: rows }));
  }
}