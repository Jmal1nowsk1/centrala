/**
 * Budowniczy akcji AMI `Redirect` dołączającej kanał do konference 3-stronnej.
 *
 * Asterisk AMI nie ma akcji "Conference" — standardowy wzorzec (zgodny z hangup/transfer):
 * kanał jest przekierowywany do kontekstu `conference`, którego jedyną aplikacją jest
 * ConfBridge (budowniczy + ConfBridge canalizuje rozmowę do pokoju konferencyjnego).
 * Format akcji AMI: linie "Klucz: wartość" rozdzielone CRLF, kończone podwójnym CRLF.
 * Czysty builder — bez I/O, w pełni testowalny jednostkowo.
 */
export interface ConferenceInput {
  /** Kanał dołączany do konference, np. "PJSIP/101" lub "SIP/101". */
  channel: string;
  /** Cel/docelowy kanał konference (druga noga 3-way), np. numer wewnętrzny. */
  target: string;
}

/** Kontekst dialplanu, do którego przekierowujemy kanał, aby dołączyć do konference. */
export const CONFERENCE_CONTEXT = 'conference';

/** Ekstensja w kontekście `conference` — cel konference (spoza kanału bazowego). */
export const CONFERENCE_EXTEN = 's';

export function buildConferenceAction(input: ConferenceInput): string {
  const lines = [
    'Action: Redirect',
    `Channel: ${input.channel}`,
    `Context: ${CONFERENCE_CONTEXT}`,
    `Exten: ${input.target}`,
  ];
  return `${lines.join('\r\n')}\r\n\r\n`;
}