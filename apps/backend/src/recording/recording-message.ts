/**
 * Budowniczy akcji AMI `MixMonitor` (nagrywanie rozmów, app_mixmonitor).
 *
 * Format akcji AMI: linie "Klucz: wartość" rozdzielone CRLF, kończone podwójnym CRLF.
 * Czysty builder — bez I/O, w pełni testowalny jednostkowo.
 */
export interface MixMonitorInput {
  /** Kanał do nagrania, np. "PJSIP/101" lub "SIP/101". */
  channel: string;
  /** Ścieżka/plik zapisu nagrania (relatywnie względem katalogu nagrań Asteriska). */
  file: string;
  /** Który strumień nagrywać: 'both' (domyślnie) | 'in' | 'out'. */
  mix?: 'both' | 'in' | 'out' | undefined;
}

/** Poprawność nazwy pliku: tylko znaki bezpiecznej nazwy (ochrona przed wyciekiem ścieżki). */
export const SAFE_FILENAME = /^[A-Za-z0-9._-]+$/;

export function buildMixMonitorAction(input: MixMonitorInput): string {
  const lines = [
    'Action: MixMonitor',
    `Channel: ${input.channel}`,
    `File: ${input.file}`,
  ];
  if (input.mix !== undefined) {
    lines.push(`Mix: ${input.mix}`);
  }
  return `${lines.join('\r\n')}\r\n\r\n`;
}