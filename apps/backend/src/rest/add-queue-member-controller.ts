import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import type { AddQueueMemberService } from '../queues/add-queue-member-service.js';

export const addQueueMemberBodySchema = z.object({
  queue: z.string().min(1).max(128),
  endpoint: z.string().min(1).max(128),
  paused: z.boolean().optional(),
});

export type AddQueueMemberBody = z.infer<typeof addQueueMemberBodySchema>;

/**
 * Kontroler dodawania członka kolejki = tylko transport HTTP (AGENTS.md).
 * Logika w AddQueueMemberService; insert do queue_members dotyczy wyłącznie
 * przyszłych rozmów, więc błąd jest gaszony (best-effort) — rozmowy żyją dalej.
 */
export class AddQueueMemberController {
  constructor(private readonly addQueueMemberService: AddQueueMemberService) {}

  async addMember(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = addQueueMemberBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.addQueueMemberService.addMember(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}