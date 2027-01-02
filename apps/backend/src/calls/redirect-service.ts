import { buildRedirectAction } from './redirect-message.js';
import type { RedirectInput } from './redirect-message.js';
import type { AmiActionTransport } from './originate-service.js';

export interface RedirectResult {
  ok: boolean;
}

/** Port wysyłki akcji redirect — kontroler zależy od kontraktu, nie od implementacji (DI, AGENTS.md). */
export interface RedirectDispatcher {
  redirect(input: RedirectInput): Promise<RedirectResult>;
}

/**
 * Przekierowanie trwającej rozmowy (Etap 1): AMI Action: Redirect do numeru/kolejki docelowej.
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania nie przerywa rozmów;
 * zamiast tego zwracamy `ok: false` i kontroler decyduje o kodzie HTTP.
 */
export class RedirectService implements RedirectDispatcher {
  constructor(private readonly transport: AmiActionTransport) {}

  async redirect(input: RedirectInput): Promise<RedirectResult> {
    try {
      this.transport.sendRawAction(buildRedirectAction(input));
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
}