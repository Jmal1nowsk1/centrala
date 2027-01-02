/**
 * Budowniczy akcji AMI `Redirect` (przekierowanie trwającej rozmowy do innego numeru/kolejki).
 *
 * Format akcji AMI: linie "Klucz: wartość" rozdzielone CRLF, kończone podwójnym CRLF.
 * Czysty builder — bez I/O, w pełni testowalny jednostkowo.
 */
export interface RedirectInput {
  /** Kanał objęty przekierowaniem, np. "PJSIP/101" lub "SIP/101". */
  channel: string;
  /** Docelowy numer/extension, np. numer kolejki lub wewnętrzny. */
  extension: string;
  /** Kontekst dialplanu (opcjonalny; domyślnie decyduje Asterisk). */
  context?: string | undefined;
}

export function buildRedirectAction(input: RedirectInput): string {
  const lines = [
    'Action: Redirect',
    `Channel: ${input.channel}`,
    `Exten: ${input.extension}`,
  ];
  if (input.context !== undefined) {
    lines.push(`Context: ${input.context}`);
  }
  return `${lines.join('\r\n')}\r\n\r\n`;
}