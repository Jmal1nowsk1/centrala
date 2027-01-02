import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import type { CreateQueueService } from '../queues/create-queue-service.js';

export const createQueueBodySchema = z.object({
  name: z.string().min(1).max(128),
  strategy: z.string().min(1).max(64).optional(),
});

export type CreateQueueBody = z.infer<typeof createQueueBodySchema>;

/**
 * Kontroler tworzenia kolejki = tylko transport HTTP (AGENTS.md).
 * Logika w CreateQueueService; insert do `queues` dotyczy wyłącznie przyszłych
 * rozmów, więc błąd jest gaszony (best-effort) — rozmowy żyją dalej.
 */
export class CreateQueueController {
  constructor(private readonly createQueueService: CreateQueueService) {}

  async createQueue(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks).toString('utf8');

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(raw);
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'invalid_json' }));
      return;
    }

    const parsed = createQueueBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.createQueueService.createQueue(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}