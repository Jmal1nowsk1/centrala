import type { AsteriskEventRow } from './event-reader.js';

/**
 * Klasyfikacja zdarzeń `asterisk_events` pod kolumnę webhooków CRM (Etap 4).
 *
 * Czysta, deterministyczna funkcja: to samo wejście → ten sam wynik, więc powtórzona dostawa
 * AMI (edge-triggered, zdarzenie może dotrzeć dwukrotnie) nie produkuje sprzecznych webhooków.
 * Wyjście `null` = zdarzenie nie jest interesujące dla CRM (np. brak nagłówka Queue).
 */
export interface QueueWebhookPayload {
  /** Nazwa kolejki z nagłówka AMI `Queue`. */
  queue: string;
  /** Wynik końcowy: answered (odebrane), abandoned (porzucone), other (inne zakończenia). */
  outcome: 'answered' | 'abandoned' | 'other';
  /** Identyfikator kanału/rozmowy — klucz idempotencji po stronie konsumenta. */
  uniqueId: string | null;
  /** Sygnatura zdarzenia DialEnd (DialStatus). */
  dialStatus: string;
  occurredAt: string;
}

/**
 * Zwraca payload webhooka CRM, gdy zdarzenie jest DialEnd z nagłówkiem `Queue`;
 * w przeciwnym razie null (brak webhooka). Bez stanów wewnętrznych — functionally pure.
 */
export function classifyQueueWebhook(event: AsteriskEventRow): QueueWebhookPayload | null {
  if (event.event !== 'DialEnd') return null;
  const queue = event.headers['Queue'];
  if (queue === undefined || queue === '') return null;

  const dialStatus = event.headers['DialStatus'] ?? '';
  const outcome: QueueWebhookPayload['outcome'] =
    dialStatus === 'ANSWERED' ? 'answered' : dialStatus === 'ORIGINATE_CANCEL' ? 'abandoned' : 'other';

  return {
    queue,
    outcome,
    uniqueId: event.uniqueId,
    dialStatus,
    occurredAt: event.receivedAt.toISOString(),
  };
}