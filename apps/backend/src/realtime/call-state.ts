import type { AmiEventRecord } from '../ami/client.js';

/**
 * Znormalizowany stan połączenia wypchnięty do klientów czasu rzeczywistego.
 * Stabilny kontrakt JSON (nie surowe nagłówki AMI), żeby frontend nie zależał od nazw kolumn AMI.
 */
export interface CallStateEvent {
  event: string;
  channel: string | null;
  caller: string | null;
  uniqueId: string | null;
  at: string;
}

/** Mapuje zdarzenie AMI na kontrakt zdarzeń realtime (czysta funkcja — bez efektów ubocznych). */
export function toCallState(record: AmiEventRecord): CallStateEvent {
  return {
    event: record.event,
    channel: record.headers['Channel'] ?? null,
    caller: record.headers['Caller'] ?? null,
    uniqueId: record.headers['UniqueId'] ?? null,
    at: record.receivedAt.toISOString(),
  };
}