import { buildOriginateAction } from './originate-message.js';
import type { OriginateInput } from './originate-message.js';

/** Port transportu akcji AMI — serwis zależy od kontraktu, nie od klienta AMI (DI, AGENTS.md). */
export interface AmiActionTransport {
  sendRawAction(actionText: string): void;
}

export interface OriginateResult {
  ok: boolean;
}

/** Port wysyłki akcji originate — kontroler zależy od kontraktu, nie od implementacji (DI, AGENTS.md). */
export interface OriginateDispatcher {
  originate(input: OriginateInput): Promise<OriginateResult>;
}

/**
 * Outbound origination (Etap 1): wywołanie numeru przez AMI Action: Originate.
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY nie rzucany — awaria sterowania nie przerywa rozmów;
 * zamiast tego zwracamy `ok: false` i kontroler decyduje o kodzie HTTP.
 */
export class OutboundOriginateService {
  constructor(private readonly transport: AmiActionTransport) {}

  async originate(input: OriginateInput): Promise<OriginateResult> {
    try {
      this.transport.sendRawAction(buildOriginateAction(input));
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
}