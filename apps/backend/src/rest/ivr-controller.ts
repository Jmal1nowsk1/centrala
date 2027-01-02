import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import { IvrNavigationService } from '../ivr/ivr-navigation-service.js';

export const ivrBodySchema = z.object({
  channel: z.string().min(1).max(128),
  options: z
    .array(
      z.object({
        digit: z.string().regex(/^[0-9]$/, 'cyfra musi być cyfrą 0-9'),
        destination: z.string().min(1).max(64),
        label: z.string().max(64).optional(),
      }),
    )
    .min(1)
    .max(20),
  pressed: z.string().min(1).max(64),
});

export type IvrBody = z.infer<typeof ivrBodySchema>;

/**
 * Kontroler IVR = tylko transport HTTP (AGENTS.md).
 * Translacja DTMF -> docelowa kolejka; błąd sterowania best-effort (degradacja, nie przerwanie rozmów).
 */
export class IvrController {
  constructor(private readonly ivrService: IvrNavigationService) {}

  async navigate(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = ivrBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.ivrService.navigate(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}
