import type { IncomingMessage, ServerResponse } from 'node:http';
import { memberSummaryQuerySchema } from './validation.js';
import type { MemberSummaryQueryService } from './member-summary-query-service.js';

/**
 * Kontroler agregacji stanu członków kolejki (GET /api/v1/queues/members/summary) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class MemberSummaryController {
  constructor(private readonly service: MemberSummaryQueryService) {}

  async listMemberSummary(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = memberSummaryQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    let rows: unknown[];
    try {
      rows = await this.service.listMemberSummary(parsed.data);
    } catch {
      rows = [];
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ summaries: rows }));
  }
}