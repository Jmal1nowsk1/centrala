import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import type { DeleteQueueService } from '../queues/delete-queue-service.js';

export const deleteQueueBodySchema = z.object({
  name: z.string().min(1).max(128),
});

export type DeleteQueueBody = z.infer<typeof deleteQueueBodySchema>;

/**
 * Kontroler usuwania kolejki = tylko transport HTTP (AGENTS.md).
 * Logika w DeleteQueueService; DELETE dotyczy wyłącznie przyszłych rozmów,
 * więc błąd jest gaszony (best-effort) — rozmowy żyją dalej.
 */
export class DeleteQueueController {
  constructor(private readonly deleteQueueService: DeleteQueueService) {}

  async deleteQueue(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = deleteQueueBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.deleteQueueService.deleteQueue(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}