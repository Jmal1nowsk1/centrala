/**
 * Budowanie payloadu Loki (Etap 5 — monitoring).
 *
 * Loki push API JSON: { "streams": [ { "stream": {labels}, "values": [[nano, linia], ...] } ] }.
 * Czysty moduł bez I/O — zgodnie z AGENTS.md awaria wysyłki logów nigdy nie przerywa rozmów;
 * wywołanie jest fire-and-forget w Application.
 */

import type { CallStateEvent } from '../realtime/call-state.js';

/** Wiersz payloadu Loki w formacie JSON push API. */
export interface LokiStream {
  stream: Record<string, string>;
  values: [string, string][];
}

export interface LokiPayload {
  streams: LokiStream[];
}

/**
 * Konwertuje zdarzenie AMI na strumień Loki: etykiety (event, channel) + jedna linia tekstu.
 * Zwraca pustą tablicę streams, gdy zdarzenie nie ma nazwy (brak etykiet = brak strumienia).
 */
export function buildLokiPayload(events: CallStateEvent[], now: Date): LokiPayload {
  const streams: LokiStream[] = [];
  for (const event of events) {
    if (event.event.length === 0) continue;
    const stream: Record<string, string> = { event: event.event };
    if (event.channel !== null) stream.channel = event.channel;
    streams.push({
      stream,
      values: [[timestampNanos(now), event.event]],
    });
  }
  return { streams };
}

/** Znacznik czasu w nanosekundach jako string (format_acceptowany przez Loki push API). */
export function timestampNanos(date: Date): string {
  return String(date.getTime()) + '000000';
}