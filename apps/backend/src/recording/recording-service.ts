import { buildMixMonitorAction } from './recording-message.js';
import type { MixMonitorInput } from './recording-message.js';
import type { AmiActionTransport } from '../calls/originate-service.js';

export interface RecordingResult {
  ok: boolean;
  /** Kanał objęty nagrywaniem, gdy żądanie trafiło do transportu. */
  channel: string | null;
  /** Nazwa pliku zapisu nagrania, gdy żądanie trafiło do transportu. */
  file: string | null;
}

/**
 * Nagrywanie rozmów (Etap 1): sterowanie nagrywaniem przez AMI Action: MixMonitor.
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania nagrywaniem
 * nie przerywa trwających rozmów; zwracamy `ok: false` i kontroler decyduje o kodzie HTTP.
 */
export class RecordingService {
  constructor(private readonly transport: AmiActionTransport) {}

  async startRecording(input: MixMonitorInput): Promise<RecordingResult> {
    try {
      this.transport.sendRawAction(buildMixMonitorAction(input));
      return { ok: true, channel: input.channel, file: input.file };
    } catch {
      return { ok: false, channel: input.channel, file: input.file };
    }
  }
}