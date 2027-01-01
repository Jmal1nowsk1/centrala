import type { IncomingMessage, ServerResponse } from 'node:http';
import { listQueuesQuerySchema } from './validation.js';
import type { QueuesQueryService } from './queues-query-service.js';

/**
 * Kontroler kolejek = tylko transport HTTP (AGENTS.md). Logika w QueuesQueryService.
 */
export class QueuesController {
  constructor(private readonly service: QueuesQueryService) {}

  async list(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = listQueuesQuerySchema.safeParse({
      name: url.searchParams.get('name') ?? undefined,
      strategy: url.searchParams.get('strategy') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const rows = await this.service.listQueues(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ queues: rows }));
  }
}
