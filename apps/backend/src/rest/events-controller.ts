import type { IncomingMessage, ServerResponse } from 'node:http';
import { listEventsQuerySchema, eventDtoSchema } from './validation.js';
import type { EventsQueryService } from './events-query-service.js';

/**
 * Kontroler = tylko transport HTTP (AGENTS.md). Logika w EventsQueryService.
 * Walidacja wejścia przez zod; błąd walidacji → 400 z listą problemów.
 */
export class EventsController {
  constructor(private readonly service: EventsQueryService) {}

  async list(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = listEventsQuerySchema.safeParse({
      event: url.searchParams.get('event') ?? undefined,
      channel: url.searchParams.get('channel') ?? undefined,
      from: url.searchParams.get('from') ?? undefined,
      to: url.searchParams.get('to') ?? undefined,
      limit: url.searchParams.get('limit') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const rows = await this.service.listEvents(parsed.data);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ events: rows }));
  }
}