import { buildConferenceAction } from './conference-message.js';
import type { ConferenceInput } from './conference-message.js';
import type { AmiActionTransport } from './originate-service.js';

export interface ConferenceResult {
  ok: boolean;
}

/** Port wysyłki akcji konference — kontroler zależy od kontraktu, nie od implementacji (DI, AGENTS.md). */
export interface ConferenceDispatcher {
  joinConference(input: ConferenceInput): Promise<ConferenceResult>;
}

/**
 * 3-way conference (Etap 1): AMI Action: Redirect do kontekstu `conference`.
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania nie przerywa rozmów;
 * zamiast tego zwracamy `ok: false` i kontroler decyduje o kodzie HTTP.
 */
export class ConferenceService implements ConferenceDispatcher {
  constructor(private readonly transport: AmiActionTransport) {}

  async joinConference(input: ConferenceInput): Promise<ConferenceResult> {
    try {
      this.transport.sendRawAction(buildConferenceAction(input));
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
}