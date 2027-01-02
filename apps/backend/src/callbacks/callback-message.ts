import { buildOriginateAction } from '../calls/originate-message.js';
import type { OriginateInput } from '../calls/originate-message.js';

/**
 * Callback klienta (Etap 1): klient żąda oddzwonienia; po odebraniu jego numeru
 * Asterisk łączy go z kolejką docelową (Extn = kolejka). Czysty builder na bazie
 * akcji AMI `Originate` — bez I/O, w pełni testowalny jednostkowo.
 */
export interface CallbackRequestInput {
  /** Numer telefonu klienta (kanał docelowy), np. "PJSIP/101". */
  channel: string;
  /** Docelowa kolejka/extension, do której trafia odbiorca po odebraniu. */
  queue: string;
  /** Limit sekund na odebranie (opcjonalny; domyślnie decyduje Asterisk). */
  timeoutSeconds?: number | undefined;
}

export function buildCallbackOriginateAction(input: CallbackRequestInput): string {
  const originateInput: OriginateInput = {
    channel: input.channel,
    extension: input.queue,
  };
  if (input.timeoutSeconds !== undefined) {
    originateInput.timeoutSeconds = input.timeoutSeconds;
  }
  return buildOriginateAction(originateInput);
}