/**
 * Budowniczy actionu AMI `Originate` (Asterisk Manager Interface).
 *
 * Format actionu AMI: linie "Klucz: wartość" rozdzielone CRLF, kończone podwójnym CRLF.
 * Czysty builder — bez I/O, w pełni testowalny jednostkowo.
 */
export interface OriginateInput {
  /** Kanał docelowy, np. "PJSIP/101" lub "SIP/101". */
  channel: string;
  /** Numer/docelowy numer wewnętrzny, trafia do pola Extn. */
  extension: string;
  /** Limit sekund na odebranie (opcjonalny; domyślnie decyduje Asterisk). */
  timeoutSeconds?: number | undefined;
}

export function buildOriginateAction(input: OriginateInput): string {
  const lines = [
    'Action: Originate',
    `Channel: ${input.channel}`,
    `Extn: ${input.extension}`,
  ];
  if (input.timeoutSeconds !== undefined) {
    lines.push(`Timeout: ${input.timeoutSeconds}`);
  }
  lines.push('Async: True');
  return `${lines.join('\r\n')}\r\n\r\n`;
}