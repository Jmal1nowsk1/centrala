import type { IncomingMessage, ServerResponse } from 'node:http';

import { activeCallsQuerySchema } from './validation.js';
import type { ActiveCallsQueryService } from './active-calls-query-service.js';

/**
 * Kontroler aktywnych rozmów = tylko transport HTTP (AGENTS.md).
 * Logika w ActiveCallsQueryService; walidacja wejścia przez zod na granicy HTTP.
 */
export class ActiveCallsController {
  constructor(private readonly activeCallsService: ActiveCallsQueryService) {}

  async listActive(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = activeCallsQuerySchema.safeParse({
      channel: url.searchParams.get('channel') ?? undefined,
      limit: url.searchParams.get('limit') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const rows = await this.activeCallsService.listActiveCalls(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ calls: rows }));
  }
}