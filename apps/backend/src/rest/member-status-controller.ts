import type { IncomingMessage, ServerResponse } from 'node:http';
import { memberStatusQuerySchema } from './validation.js';
import type { MemberStatusQueryService } from './member-status-query-service.js';

/**
 * Kontroler podglądu stanu członków kolejki (GET /api/v1/queues/members/status) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class MemberStatusController {
  constructor(private readonly service: MemberStatusQueryService) {}

  async listMemberStatus(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = memberStatusQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
      endpoint: url.searchParams.get('endpoint') ?? undefined,
      paused: url.searchParams.get('paused') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    let rows: unknown[];
    try {
      rows = await this.service.listMemberStatus(parsed.data);
    } catch {
      rows = [];
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ members: rows }));
  }
}