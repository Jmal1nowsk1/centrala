/**
 * Budowniczy akcji AMI `Redirect` kończenia aktywnej rozmowy (hangup).
 *
 * Uzasadnienie: AMI nie ma bezpośredniej akcji "Hangup" — standardowy wzorzec Asterisk
 * to przekierowanie kanału do kontekstu dialplanu, którego jedyną aplikacją jest `Hangup()`.
 * Format akcji AMI: linie "Klucz: wartość" rozdzielone CRLF, kończone podwójnym CRLF.
 * Czysty builder — bez I/O, w pełni testowalny jednostkowo.
 */
export interface HangupInput {
  /** Kanał do zakończenia, np. "PJSIP/101" lub "SIP/101". */
  channel: string;
}

/** Kontekst dialplanu, do którego przekierowujemy kanał, aby zakończyć rozmowę. */
export const HANGUP_CONTEXT = 'hangup';

/** Ekstensja w kontekście `hangup`, której aplikacją jest Hangup() (patrz extensions.conf). */
export const HANGUP_EXTEN = 's';

export function buildHangupAction(input: HangupInput): string {
  const lines = [
    'Action: Redirect',
    `Channel: ${input.channel}`,
    `Context: ${HANGUP_CONTEXT}`,
    `Exten: ${HANGUP_EXTEN}`,
  ];
  return `${lines.join('\r\n')}\r\n\r\n`;
}