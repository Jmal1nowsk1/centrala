/**
 * Budowniczy akcji AMI `Redirect` opuszczającej konference (unconference).
 *
 * Uzasadnienie: AMI nie ma akcji "ConferenceLeave" — standardowy wzorzec Asterisk
 * (zgodny z hangup/transfer/conference): kanał jest przekierowywany do kontekstu `unconference`,
 * którego jedyną aplikacją jest powrót do normalnego przepływu rozmowy. Przerwanie aplikacji
 * ConfBridge przez Redirect kończy udział kanału w pokoju konferencyjnym.
 * Format akcji AMI: linie "Klucz: wartość" rozdzielone CRLF, kończone podwójnym CRLF.
 * Czysty builder — bez I/O, w pełni testowalny jednostkowo.
 */
export interface UnconferenceInput {
  /** Kanał opuszczający konference, np. "PJSIP/101" lub "SIP/101". */
  channel: string;
  /** Cel po opuszczeniu konference (opcjonalny) — numer, do którego trafia kanał. */
  target?: string | undefined;
}

/** Kontekst dialplanu, do którego przekierowujemy kanał, aby opuścić konference. */
export const UNCONERENCE_CONTEXT = 'unconference';

export function buildUnconferenceAction(input: UnconferenceInput): string {
  const lines = ['Action: Redirect', `Channel: ${input.channel}`, `Context: ${UNCONERENCE_CONTEXT}`];
  if (input.target !== undefined && input.target.length > 0) {
    lines.push(`Exten: ${input.target}`);
  }
  return `${lines.join('\r\n')}\r\n\r\n`;
}
