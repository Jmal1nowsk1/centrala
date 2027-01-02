/**
 * Budowniczy akcji AMI `StopMixMonitor` (zatrzymanie nagrywania rozmowy, app_mixmonitor).
 *
 * Format akcji AMI: linie "Klucz: wartość" rozdzielone CRLF, kończone podwójnym CRLF.
 * Czysty builder — bez I/O, w pełni testowalny jednostkowo.
 */
export interface StopRecordingInput {
  /** Kanał, którego nagrywanie ma zostać zatrzymane, np. "PJSIP/101". */
  channel: string;
  /** opcjonalnie: plik, który ma przestać być pisany (gdy nagrano wiele strumieni). */
  file?: string | undefined;
}

export function buildStopRecordingAction(input: StopRecordingInput): string {
  const lines = ['Action: StopMixMonitor', `Channel: ${input.channel}`];
  if (input.file !== undefined) {
    lines.push(`File: ${input.file}`);
  }
  return `${lines.join('\r\n')}\r\n\r\n`;
}