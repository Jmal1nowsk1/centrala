import type { IncomingMessage, ServerResponse } from 'node:http';
import { answeredCallsQuerySchema } from './validation.js';
import type { AnsweredCallsQueryService } from './answered-calls-query-service.js';

/**
 * Kontroler szczegółowych odebranych rozmów (GET /api/v1/reports/answered-calls) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class AnsweredCallsController {
  constructor(private readonly service: AnsweredCallsQueryService) {}

  async listAnsweredCalls(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = answeredCallsQuerySchema.safeParse({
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
      rows = await this.service.listAnsweredCalls(parsed.data);
    } catch {
      rows = [];
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ calls: rows }));
  }
}