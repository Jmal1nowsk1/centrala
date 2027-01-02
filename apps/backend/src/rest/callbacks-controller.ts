import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import { CallbackService } from '../callbacks/callback-service.js';

export const callbackBodySchema = z.object({
  channel: z.string().min(1).max(128),
  queue: z.string().min(1).max(64),
  timeoutSeconds: z.number().int().min(1).max(300).optional(),
});

export type CallbackBody = z.infer<typeof callbackBodySchema>;

/**
 * Kontroler callbacków = tylko transport HTTP (AGENTS.md).
 * Żądanie oddzwonienia jest best-effort — błąd sterowania nie przerywa rozmów.
 */
export class CallbacksController {
  constructor(private readonly callbackService: CallbackService) {}

  async requestCallback(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = callbackBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.callbackService.requestCallback(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}