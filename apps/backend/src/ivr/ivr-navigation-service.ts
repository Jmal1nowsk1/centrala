import { resolveIvrSelection } from './ivr-menu.js';
import type { IvrSelectionInput } from './ivr-menu.js';
import type { OriginateDispatcher } from '../calls/originate-service.js';

/** Wejście nawigacji IVR: kanał rozmówcy + opcje menu + cyfra zagniezdła (postawiona przez rozmówcę). */
export interface IvrNavigationInput extends IvrSelectionInput {
  /** Kanał rozmówcy, np. "PJSIP/101" (pole Channel akcji Originate). */
  channel: string;
}

export interface IvrNavigationResult {
  ok: boolean;
  /** Cyfra wykryta w sekwencji DTMF (gdy wybór pasuje do opcji menu). */
  digit: string | null;
  /** Docelowy extension, gdy wybór pasuje do opcji menu. */
  destination: string | null;
  matched: boolean;
}

/**
 * IVR (interaktywna obsługa menu): translacja cyfry DTMF naciskanej przez rozmówcę
 * na docelową kolejkę i best-effort wysyłka akcji Originate do Asteriska.
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania nie przerywa rozmów.
 */
export class IvrNavigationService {
  constructor(private readonly dispatcher: OriginateDispatcher) {}

  async navigate(input: IvrNavigationInput): Promise<IvrNavigationResult> {
    const resolution = resolveIvrSelection(input);
    if (resolution.kind !== 'matched') {
      return { ok: false, digit: resolution.digit, destination: null, matched: false };
    }
    const originateInput = { channel: input.channel, extension: resolution.destination };
    try {
      const result = await this.dispatcher.originate(originateInput);
      return { ok: result.ok, digit: resolution.digit, destination: resolution.destination, matched: true };
    } catch {
      return { ok: false, digit: resolution.digit, destination: resolution.destination, matched: true };
    }
  }
}
