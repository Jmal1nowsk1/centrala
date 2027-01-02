import { buildCallbackOriginateAction } from './callback-message.js';
import type { CallbackRequestInput } from './callback-message.js';
import type { AmiActionTransport } from '../calls/originate-service.js';

export interface CallbackResult {
  ok: boolean;
  /** Numer telefonu odbiorcy (kanał), gdy żądanie trafiło do transportu. */
  channel: string | null;
  /** Docelowa kolejka, gdy żądanie trafiło do transportu. */
  queue: string | null;
}

/**
 * Callback klienta: klient żąda oddzwonienia — po odebraniu jego numeru
 * Asterisk łączy go z kolejką docelową (Extn = kolejka w akcji Originate).
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania nie przerywa rozmów.
 */
export class CallbackService {
  constructor(private readonly transport: AmiActionTransport) {}

  async requestCallback(input: CallbackRequestInput): Promise<CallbackResult> {
    try {
      this.transport.sendRawAction(buildCallbackOriginateAction(input));
      return { ok: true, channel: input.channel, queue: input.queue };
    } catch {
      return { ok: false, channel: input.channel, queue: input.queue };
    }
  }
}