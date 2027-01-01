import type { IncomingMessage, ServerResponse } from 'node:http';
import { reportsQuerySchema } from './validation.js';
import type { ReportsQueryService } from './reports-query-service.js';

/**
 * Kontroler raportów = tylko transport HTTP (AGENTS.md). Logika w ReportsQueryService.
 */
export class ReportsController {
  constructor(private readonly service: ReportsQueryService) {}

  async list(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = reportsQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
      from: url.searchParams.get('from') ?? undefined,
      to: url.searchParams.get('to') ?? undefined,
      outcome: url.searchParams.get('outcome') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const rows = await this.service.listQueueReports(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ reports: rows }));
  }
}