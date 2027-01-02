import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

import { OutboundCampaignService } from '../campaigns/campaign-service.js';
import type { CampaignTarget, CampaignResult } from '../campaigns/campaign-service.js';

export const campaignBodySchema = z.object({
  targets: z.array(
    z.object({
      channel: z.string().min(1).max(128),
      extension: z.string().min(1).max(64),
      timeoutSeconds: z.number().int().min(1).max(300).optional(),
    }),
  ).min(1).max(500),
});

export type CampaignBody = z.infer<typeof campaignBodySchema>;

/**
 * Kontroler kampanii outbound = tylko transport HTTP (AGENTS.md).
 * Każdy cel jest dialowany niezależnie; błąd celu nie przerywa pozostałych (best-effort per cel).
 */
export class CampaignsController {
  constructor(private readonly campaignService: OutboundCampaignService) {}

  async dialCampaign(req: IncomingMessage, res: ServerResponse): Promise<void> {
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

    const parsed = campaignBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const targets: CampaignTarget[] = parsed.data.targets.map((t) => ({
      channel: t.channel,
      extension: t.extension,
      timeoutSeconds: t.timeoutSeconds,
    }));

    const result: CampaignResult = await this.campaignService.dialCampaign(targets);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  }
}