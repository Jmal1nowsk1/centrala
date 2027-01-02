import type { QueueWebhookPayload } from './queue-event-classifier.js';

/** Minimalny kontrakt kolejki BullMQ (strukturalnie zgodny z bullmq Queue.add) — bez zależności w kodzie domenowym. */
export interface BullQueueLike {
  add(name: string, data: unknown): Promise<unknown>;
}

/**
 * Adapter kolejki BullMQ (Etap 4).
 *
 * Worker zdarzeń `asterisk_events` wrzuca tu każdy zweryfikowany payload; BullMQ guarantee'uje
 * co najmniej jednorazową dostawę do konsumenta (webhook CRM). Błąd enqueue jest zwracany jako false,
 * ale nigdy nie rzucony — awaria kolejki nie może przerwać potoku zdarzeń (AGENTS.md).
 */
export class BullQueueAdapter {
  constructor(private readonly queue: BullQueueLike | null) {}

  async enqueue(payload: QueueWebhookPayload): Promise<boolean> {
    if (this.queue === null) return false; // brak Redis → degradacja, brak duplikatów w kolejce
    try {
      await this.queue.add('queue-events', payload);
      return true;
    } catch {
      return false;
    }
  }
}