import type { QueueWebhookPayload } from './queue-event-classifier.js';

/** Minimalny kontrakt HTTP (strukturalnie zgodny z globalnym fetch) — bez zależności w kodzie domenowym. */
export interface HttpPoster {
  post(url: string, body: string): Promise<void>;
}

/**
 * Dyspozytor webhooków CRM (Etap 4).
 *
 * Zgodnie z AGENTS.md: wysyłka do CRM jest "best effort" — każdy błąd HTTP/timeout jest gaszony,
 * żeby awaria CRM nigdy nie wpływała na telefonię. Zdarzenia trafiają też do kolejki BullMQ (jeśli
 * Redis jest skonfigurowany), żeby konsument mógł ponawiać dostawy bez wpływu na rozmowy.
 */
export class CrmWebhookDispatcher {
  constructor(
    private readonly poster: HttpPoster,
    private readonly baseUrl: string | undefined,
  ) {}

  /** Zwraca true, jeśli wysyłka powiodła się; false = błąd (zgaśnie, wywołanie nie propaguje wyjątku). */
  async dispatch(payload: QueueWebhookPayload): Promise<boolean> {
    if (this.baseUrl === undefined) return false; // degradacja: brak CRM skonfigurowanego
    try {
      await this.poster.post(this.baseUrl, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }
}

/** Domyślny dyspozytor oparty o globalny fetch (produkcja). */
export class FetchHttpPoster implements HttpPoster {
  async post(url: string, body: string): Promise<void> {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (!res.ok) throw new Error(`CRM webhook HTTP ${res.status}`);
  }
}