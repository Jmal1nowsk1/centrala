import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import type { PauseQueueMemberService } from '../queues/pause-queue-member-service.js';

export const pauseQueueMemberBodySchema = z.object({
  queue: z.string().min(1).max(128),
  endpoint: z.string().min(1).max(128),
  paused: z.boolean(),
});

export type PauseQueueMemberBody = z.infer<typeof pauseQueueMemberBodySchema>;

/**
 * Kontroler wstrzymania/wznowienia pojedynczego członka kolejki = tylko transport HTTP (AGENTS.md).
 * Logika w PauseQueueMemberService; UPDATE z queue_members dotyczy wyłącznie
 * przyszłych rozmów, więc błąd jest gaszony (best-effort) — rozmowy żyją dalej.
 */
export class PauseQueueMemberController {
  constructor(private readonly pauseQueueMemberService: PauseQueueMemberService) {}

  async setMemberPaused(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = pauseQueueMemberBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.pauseQueueMemberService.setMemberPaused(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}