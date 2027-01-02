import type { IncomingMessage, ServerResponse } from 'node:http';
import { abandonRateAlertsQuerySchema } from './validation.js';
import type { AbandonRateAlertsQueryService } from './abandon-rate-alerts-query-service.js';

/**
 * Kontroler alertów progowych wskaźnika porzuceń (GET /api/v1/reports/abandon-rate-alerts) = tylko transport HTTP (AGENTS.md).
 * Tylko odczyt (SELECT) — błąd zapytania jest gaszony i zwracany jako pusta lista,
 * żeby degradacja nigdy nie przenosiła się na trwające rozmowy.
 */
export class AbandonRateAlertsController {
  constructor(private readonly service: AbandonRateAlertsQueryService) {}

  async listAbandonRateAlerts(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parsed = abandonRateAlertsQuerySchema.safeParse({
      queue: url.searchParams.get('queue') ?? undefined,
      from: url.searchParams.get('from') ?? undefined,
      to: url.searchParams.get('to') ?? undefined,
      threshold: url.searchParams.get('threshold') ?? undefined,
    });

    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    let rows: unknown[] = [];
    try {
      rows = await this.service.listAbandonRateAlerts(parsed.data);
    } catch {
      // Błąd zapytania jest gaszony: zwracamy pustą listę, żeby degradacja nie przerwała rozmów (AGENTS.md).
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ abandonRateAlerts: rows }));
  }
}