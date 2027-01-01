import type { AmiMessage } from './types.js';

/**
 * Parser wiadomości AMI (Asterisk Manager Interface).
 *
 * Format AMI: bloki nagłówków oddzielone podwójnym CRLF.
 * Pierwsza linia bloku to zwykle nazwa zdarzenia ("Event: ...").
 * Parsing jest czysty — bez efektów ubocznych, deterministyczny.
 *
 * Zwraca wiadomości wraz z liczbą zużytych bajtów, aby klient mógł
 * buforować niedokończone fragmenty strumienia TCP.
 */

export type ParsedFrame = {
  message: AmiMessage;
  /** Liczba zużytych bajtów surowego strumienia. */
  consumed: number;
};

const SEPARATOR = '\r\n\r\n';

/** Normalizuje nazwy nagłówków AMI do canonical form (pierwsza litera upper). */
export function normalizeHeaderKey(key: string): string {
  return key
    .split(/[-_]/)
    .map((part) => (part.length > 0 ? part[0]!.toUpperCase() + part.slice(1).toLowerCase() : part))
    .join('');
}

export function parseFrames(buffer: string): { frames: ParsedFrame[]; rest: string } {
  const frames: ParsedFrame[] = [];
  let rest = buffer;

  while (true) {
    const idx = rest.indexOf(SEPARATOR);
    if (idx === -1) break;
    const rawBlock = rest.slice(0, idx);
    const consumed = idx + SEPARATOR.length;
    rest = rest.slice(consumed);

    // Nagłówki zapisujemy pod oryginalną nazwą (bez zmiany wielkości),
    // bo realny Asterisk emituje m.in. "UniqueId" — konsument czyta ten klucz.
    const headers: Record<string, string> = {};
    const lines = rawBlock.split('\r\n');
    for (const line of lines) {
      if (line.length === 0) continue;
      const colon = line.indexOf(':');
      if (colon <= 0) continue; // linia bez ":" — ignorable garbage
      const key = line.slice(0, colon).trim();
      const value = line.slice(colon + 1).trim();
      if (key.length > 0) headers[key] = value;
    }

    frames.push({ message: { headers, body: '' }, consumed });
  }

  return { frames, rest };
}

/** Ekstrakcja nazwy zdarzenia z wiadomości AMI (jeśli to zdarzenie). */
export function eventName(message: AmiMessage): string | null {
  const raw = message.headers['Event'];
  return typeof raw === 'string' ? raw : null;
}