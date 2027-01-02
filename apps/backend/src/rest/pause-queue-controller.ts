import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import { PauseQueueService } from '../queues/pause-queue-service.js';

export const pauseQueueBodySchema = z.object({
  queue: z.string().min(1).max(128),
  operation: z.enum(['pause', 'unpause']),
});

export type PauseQueueBody = z.infer<typeof pauseQueueBodySchema>;

/**
 * Kontroler sterowania kolejką = tylko transport HTTP (AGENTS.md).
 * Wstrzymanie/wznowienie jest best-effort — błąd sterowania nie przerywa rozmów.
 */
export class PauseQueueController {
  constructor(private readonly pauseQueueService: PauseQueueService) {}

  async pauseQueue(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = pauseQueueBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.pauseQueueService.pauseQueue(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}