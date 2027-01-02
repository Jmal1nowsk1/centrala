import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import { RecordingService } from '../recording/recording-service.js';
import { SAFE_FILENAME } from '../recording/recording-message.js';

export const startRecordingBodySchema = z.object({
  channel: z.string().min(1).max(128),
  file: z.string().min(1).max(255).regex(SAFE_FILENAME, 'file must be a safe filename (A-Za-z0-9._-)'),
});

export type StartRecordingBody = z.infer<typeof startRecordingBodySchema>;

/**
 * Kontroler nagrywania rozmów = tylko transport HTTP (AGENTS.md).
 * Start nagrywania jest best-effort — błąd sterowania nie przerywa rozmów.
 */
export class RecordingController {
  constructor(private readonly recordingService: RecordingService) {}

  async startRecording(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = startRecordingBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.recordingService.startRecording(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}