import type { IncomingMessage, ServerResponse } from 'node:http';
import { queueMembersQuerySchema } from './validation.js';
import type { QueueMembersQueryService } from './queue-members-query-service.js';

/**
 * Kontroler członków kolejki = tylko transport HTTP (AGENTS.md). Logika w QueueMembersQueryService.
 * Tylko odczyt (SELECT) — nie przerywa trwających rozmów.
 */
export class QueueMembersController {
  constructor(private readonly service: QueueMembersQueryService) {}

  async listMembers(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = queueMembersQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
      limit: url.searchParams.get('limit') ?? undefined,
      offset: url.searchParams.get('offset') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const rows = await this.service.listMembers(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ members: rows }));
  }
}