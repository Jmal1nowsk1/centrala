import type { IncomingMessage, ServerResponse } from 'node:http';
import { otherCallsQuerySchema } from './validation.js';
import type { OtherCallsQueryService } from './other-calls-query-service.js';

/**
 * Kontroler szczegółowych rozmów z nieznanym wynikiem (GET /api/v1/reports/other-calls) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class OtherCallsController {
  constructor(private readonly service: OtherCallsQueryService) {}

  async listOtherCalls(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = otherCallsQuerySchema.safeParse({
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
      rows = await this.service.listOtherCalls(parsed.data);
    } catch {
      rows = [];
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ calls: rows }));
  }
}