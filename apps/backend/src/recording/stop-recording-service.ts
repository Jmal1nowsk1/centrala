import { buildStopRecordingAction } from './stop-recording-message.js';
import type { StopRecordingInput } from './stop-recording-message.js';
import type { AmiActionTransport } from '../calls/originate-service.js';

export interface StopRecordingResult {
  ok: boolean;
  channel: string;
}

/** Port wysyłki akcji zatrzymania nagrania — kontroler zależy od kontraktu, nie od implementacji (DI, AGENTS.md). */
export interface StopRecordingDispatcher {
  stopRecording(input: StopRecordingInput): Promise<StopRecordingResult>;
}

/**
 * Zatrzymanie nagrywania rozmowy (Etap 1): AMI Action: StopMixMonitor.
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania nagrywaniem
 * nie przerywa trwających rozmów; zwracamy `ok: false` i kontroler decyduje o kodzie HTTP.
 */
export class StopRecordingService implements StopRecordingDispatcher {
  constructor(private readonly transport: AmiActionTransport) {}

  async stopRecording(input: StopRecordingInput): Promise<StopRecordingResult> {
    try {
      this.transport.sendRawAction(buildStopRecordingAction(input));
      return { ok: true, channel: input.channel };
    } catch {
      return { ok: false, channel: input.channel };
    }
  }
}