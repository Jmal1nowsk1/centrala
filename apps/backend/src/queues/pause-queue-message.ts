/**
 * Budowniczy akcji AMI `QueuePause` (wstrzymanie/wznowienie kolejki, app_queue).
 *
 * Format akcji AMI: linie "Klucz: wartość" rozdzielone CRLF, kończone podwójnym CRLF.
 * Czysty builder — bez I/O, w pełni testowalny jednostkowo.
 *
 * `Operation: pause`  — nowe zgłoszenia nie trafiają do kolejki (callery czekają poza kolejką).
 * `Operation: unpause` — przywraca przyjmowanie zgłoszeń.
 */
export interface QueuePauseInput {
  /** Nazwa/numer kolejki (np. "600"), np. `q.name` z tabeli queues. */
  queue: string;
  /** Czy wstrzymać czy wznowić przyjmowanie zgłoszeń. */
  operation: 'pause' | 'unpause';
}

export function buildQueuePauseAction(input: QueuePauseInput): string {
  const lines = [
    'Action: QueuePause',
    `Queue: ${input.queue}`,
    `Operation: ${input.operation}`,
  ];
  return `${lines.join('\r\n')}\r\n\r\n`;
}