import { buildHangupAction } from './hangup-message.js';
import type { HangupInput } from './hangup-message.js';
import type { AmiActionTransport } from './originate-service.js';

export interface HangupResult {
  ok: boolean;
}

/** Port wysyłki akcji kończenia rozmowy — kontroler zależy od kontraktu, nie od implementacji (DI, AGENTS.md). */
export interface HangupDispatcher {
  hangup(input: HangupInput): Promise<HangupResult>;
}

/**
 * Kończenie aktywnej rozmowy (Etap 1): AMI Action: Redirect do kontekstu `hangup`,
 * którego jedyną aplikacją jest Hangup().
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania nie przerywa rozmów;
 * zamiast tego zwracamy `ok: false` i kontroler decyduje o kodzie HTTP.
 */
export class HangupService implements HangupDispatcher {
  constructor(private readonly transport: AmiActionTransport) {}

  async hangup(input: HangupInput): Promise<HangupResult> {
    try {
      this.transport.sendRawAction(buildHangupAction(input));
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
}