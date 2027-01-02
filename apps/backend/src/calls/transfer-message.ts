/**
 * Budowniczy akcji AMI `Redirect` transfers conversations.
 *
 * Transfer = Redirect kanału do kontekstu `transfer`, którego jedyną aplikacją jest
 * Dial(PJSIP/${EXTEN}) — standardowy wzorzec Asterisk (AMI nie ma akcji "Transfer").
 * Format akcji AMI: linie "Klucz: wartość" rozdzielone CRLF, kończone podwójnym CRLF.
 * Czysty builder — bez I/O, w pełni testowalny jednostkowo.
 */
export interface TransferInput {
  /** Kanał objęty transferem, np. "PJSIP/101" lub "SIP/101". */
  channel: string;
  /** Docelowy numer/extension, np. numer kolejki lub wewnętrzny. */
  target: string;
}

/** Kontekst dialplanu, do którego przekierowujemy kanał, aby wykonać transfer. */
export const TRANSFER_CONTEXT = 'transfer';

/** Ekstensja w kontekście `transfer` — cel docelowy transferu. */
export const TRANSFER_EXTEN = 's';

export function buildTransferAction(input: TransferInput): string {
  const lines = [
    'Action: Redirect',
    `Channel: ${input.channel}`,
    `Context: ${TRANSFER_CONTEXT}`,
    `Exten: ${input.target}`,
  ];
  return `${lines.join('\r\n')}\r\n\r\n`;
}