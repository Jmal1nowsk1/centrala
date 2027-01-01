import type { AmiEventRecord } from '../ami/client.js';

/**
 * Derivacja wierszy raportów kolejek (Etap 4) — czysta logika, bez efektów ubocznych.
 *
 * Zasady (AGENTS.md): zdarzenia AMI są edge-triggered, więc funkcja jest deterministyczna
 * i idempotentna — ten sam event zawsze daje ten sam wynik (lub brak wiersza).
 *
 * Reguły klasyfikacji (tylko zdarzenie `DialEnd`):
 * - `DialStatus: ANSWERED`            → answered
 * - `DialStatus: ORIGINATE_CANCEL` → abandoned (caller anulował przed odbiorem)
 * - pozostałe (busy, no-answer…) → other
 * Bez nagłówka `Queue` (kolejka znana dopiero z kontekstu wywołania) → brak wiersza (null).
 */

export type ReportOutcome = 'answered' | 'abandoned' | 'other';

export interface DerivedReport {
  queueName: string;
  outcome: ReportOutcome;
  /** Klucz idempotencji: unikalny idem zdarzenia AMI (UniqueId lub nazwa zdarzenia). */
  sourceId: string;
  occurredAt: Date;
}

const ABANDON_STATUSES = new Set(['ORIGINATE_CANCEL']);

export function deriveQueueReport(event: AmiEventRecord): DerivedReport | null {
  if (event.event !== 'DialEnd') return null;

  const queueName = event.headers['Queue'];
  if (queueName === undefined || queueName === '') return null;

  const status = event.headers['DialStatus'] ?? '';
  let outcome: ReportOutcome = 'other';
  if (status === 'ANSWERED') outcome = 'answered';
  else if (ABANDON_STATUSES.has(status)) outcome = 'abandoned';

  const uniqueId = event.headers['UniqueId'];
  return {
    queueName,
    outcome,
    sourceId: uniqueId !== undefined && uniqueId !== '' ? uniqueId : event.event,
    occurredAt: event.receivedAt,
  };
}