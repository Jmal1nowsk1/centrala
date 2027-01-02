import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import type { RedirectDispatcher } from '../calls/redirect-service.js';

export const redirectBodySchema = z.object({
  channel: z.string().min(1).max(128),
  extension: z.string().min(1).max(64),
  context: z.string().min(1).max(64).optional(),
});

export type RedirectBody = z.infer<typeof redirectBodySchema>;

/**
 * Kontroler przekierowań = tylko transport HTTP (AGENTS.md).
 * Przekierowanie jest best-effort — błąd sterowania nie przerywa rozmów.
 */
export class RedirectController {
  constructor(private readonly redirectService: RedirectDispatcher) {}

  async redirect(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = redirectBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.redirectService.redirect(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: result.ok }));
  }
}