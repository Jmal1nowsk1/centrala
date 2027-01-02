import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import type { ConferenceDispatcher } from '../calls/conference-service.js';

export const conferenceBodySchema = z.object({
  channel: z.string().min(1).max(128),
  target: z.string().min(1).max(64),
});

export type ConferenceBody = z.infer<typeof conferenceBodySchema>;

/**
 * Kontroler konference = tylko transport HTTP (AGENTS.md).
 * Dołączenie do konference jest best-effort — błąd sterowania nie przerywa trwających rozmów.
 */
export class ConferenceController {
  constructor(private readonly conferenceService: ConferenceDispatcher) {}

  async conference(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = conferenceBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.conferenceService.joinConference(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: result.ok }));
  }
}