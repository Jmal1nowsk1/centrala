import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import type { TransferDispatcher } from '../calls/transfer-service.js';

export const transferBodySchema = z.object({
  channel: z.string().min(1).max(128),
  target: z.string().min(1).max(64),
});

export type TransferBody = z.infer<typeof transferBodySchema>;

/**
 * Kontroler transferu = tylko transport HTTP (AGENTS.md).
 * Transfer jest best-effort — błąd sterowania nie przerywa trwających rozmów.
 */
export class TransferController {
  constructor(private readonly transferService: TransferDispatcher) {}

  async transfer(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = transferBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.transferService.transfer(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: result.ok }));
  }
}