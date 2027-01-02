import type { IncomingMessage, ServerResponse } from 'node:http';
import { unavailableMembersQuerySchema } from './validation.js';
import type { UnavailableMembersQueryService } from './unavailable-members-query-service.js';

/**
 * Kontroler podglądu niedostępnych (wstrzymanych) członków kolejki (GET /api/v1/queues/members/unavailable) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class UnavailableMembersController {
  constructor(private readonly service: UnavailableMembersQueryService) {}

  async listUnavailableMembers(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = unavailableMembersQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    let rows: unknown[];
    try {
      rows = await this.service.listUnavailableMembers(parsed.data);
    } catch {
      rows = [];
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ members: rows }));
  }
}