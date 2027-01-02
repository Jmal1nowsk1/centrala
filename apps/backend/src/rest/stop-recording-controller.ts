import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import type { StopRecordingDispatcher } from '../recording/stop-recording-service.js';
import { SAFE_FILENAME } from '../recording/recording-message.js';

export const stopRecordingBodySchema = z.object({
  channel: z.string().min(1).max(128),
  file: z.string().min(1).max(255).regex(SAFE_FILENAME, 'file must be a safe filename (A-Za-z0-9._-)').optional(),
});

export type StopRecordingBody = z.infer<typeof stopRecordingBodySchema>;

/**
 * Kontroler zatrzymania nagrywania = tylko transport HTTP (AGENTS.md).
 * Zatrzymanie nagrania jest best-effort — błąd sterowania nie przerywa rozmów.
 */
export class StopRecordingController {
  constructor(private readonly stopRecordingService: StopRecordingDispatcher) {}

  async stopRecording(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = stopRecordingBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.stopRecordingService.stopRecording(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: result.ok, channel: result.channel }));
  }
}