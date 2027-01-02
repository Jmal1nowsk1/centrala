import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import type { OriginateDispatcher, OriginateResult } from '../calls/originate-service.js';

export const originateBodySchema = z.object({
  channel: z.string().min(1).max(128),
  extension: z.string().min(1).max(64),
  timeoutSeconds: z.number().int().min(1).max(300).optional(),
});

export type OriginateBody = z.infer<typeof originateBodySchema>;

/**
 * Kontroler outbound origination = tylko transport HTTP (AGENTS.md).
 * Błąd wysyłki best-effort: zwracamy kod/status bez rzucania — awaria sterowania nie przerywa rozmów.
 */
export class CallsController {
  constructor(private readonly dispatcher: OriginateDispatcher) {}

  async originate(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = originateBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result: OriginateResult = await this.dispatcher.originate(parsed.data);
    res.writeHead(result.ok ? 200 : 502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: result.ok }));
  }
}