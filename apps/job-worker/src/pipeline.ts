import { AsteriskEventReader, type AsteriskEventRow, type PgLikePool } from './event-reader.js';
import { classifyQueueWebhook } from './queue-event-classifier.js';
import { CrmWebhookDispatcher } from './crm-webhook-dispatcher.js';
import { BullQueueAdapter } from './queue-adapter.js';

/**
 * Potok zdarzeń job-workera (Etap 4).
 *
 * `asterisk_events` (ŹRÓDŁO PRAWDY, zapisywany idempotentnie przez klienta AMI) →
 * klasyfikacja → [best-effort] webhook CRM + [best-effort] kolejka BullMQ.
 *
 * Każda warstwa jest odizolowana błędami: awaria webhooków/Redis NIGDY nie propaguje się
 * na potok zdarzeń ani telefonię (AGENTS.md). Watermark (max id) gwarantuje, że to samo
 * zdarzenie nie zostanie przetworzone ponownie, nawet przy restarcie workera.
 */
export class QueueEventPipeline {
  private readonly reader: AsteriskEventReader;
  private readonly webhook: CrmWebhookDispatcher;
  private readonly queue: BullQueueAdapter;
  private watermark = '0';

  constructor(pool: PgLikePool, webhook: CrmWebhookDispatcher, queue: BullQueueAdapter, initialWatermark?: string) {
    this.reader = new AsteriskEventReader(pool);
    this.webhook = webhook;
    this.queue = queue;
    if (initialWatermark !== undefined) this.watermark = initialWatermark;
  }

  /**
   * Jedna iteracja pollowania: czyta nowe zdarzenia (id > watermark), klasyfikuje je
   * i próbuje wysłać webhook + enqueue. Zwraca liczbę wygenerowanych payloadów.
   * Wyjątki z warstw best-effort są gaszone — funkcja nie rzuca.
   */
  async pollOnce(): Promise<number> {
    let produced = 0;
    try {
      const { events, watermark } = await this.reader.readNewEvents(this.watermark);
      this.watermark = watermark;
      for (const event of events) {
        const payload = classifyQueueWebhook(event);
        if (payload === null) continue;
        produced += 1;
        try {
          await this.webhook.dispatch(payload);
        } catch {
          // Awaria webhooków CRM nie może przerwać potoku (AGENTS.md).
        }
        try {
          await this.queue.enqueue(payload);
        } catch {
          // Awaria Redis/BullMQ nie może przerwać potoku (AGENTS.md).
        }
      }
      return produced;
    } catch {
      return produced; // błąd odczytu PG: watermark bez zmian, spróbujemy ponownie przy następnym pollu
    }
  }

  /** Bieżący watermark (max id przetworzonego zdarzenia) — stan wznowienia po restarcie. */
  get currentWatermark(): string {
    return this.watermark;
  }
}