import { buildUnconferenceAction } from './unconference-message.js';
import type { UnconferenceInput } from './unconference-message.js';
import type { AmiActionTransport } from './originate-service.js';

export interface UnconferenceResult {
  ok: boolean;
}

/** Port wysyłki akcji opuszczenia konference — kontroler zależy od kontraktu, nie od implementacji (DI, AGENTS.md). */
export interface UnconferenceDispatcher {
  leaveConference(input: UnconferenceInput): Promise<UnconferenceResult>;
}

/**
 * Opuszczenie konference (Etap 1): AMI Action: Redirect do kontekstu `unconference`.
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania nie przerywa rozmów;
 * zamiast tego zwracamy `ok: false` i kontroler decyduje o kodzie HTTP.
 */
export class UnconferenceService implements UnconferenceDispatcher {
  constructor(private readonly transport: AmiActionTransport) {}

  async leaveConference(input: UnconferenceInput): Promise<UnconferenceResult> {
    try {
      this.transport.sendRawAction(buildUnconferenceAction(input));
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
}
