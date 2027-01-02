import { buildTransferAction } from './transfer-message.js';
import type { TransferInput } from './transfer-message.js';
import type { AmiActionTransport } from './originate-service.js';

export interface TransferResult {
  ok: boolean;
}

/** Port wysyłki akcji transferu — kontroler zależy od kontraktu, nie od implementacji (DI, AGENTS.md). */
export interface TransferDispatcher {
  transfer(input: TransferInput): Promise<TransferResult>;
}

/**
 * Transfer rozmowy (Etap 1): AMI Action: Redirect do kontekstu `transfer`.
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania nie przerywa rozmów;
 * zamiast tego zwracamy `ok: false` i kontroler decyduje o kodzie HTTP.
 */
export class TransferService implements TransferDispatcher {
  constructor(private readonly transport: AmiActionTransport) {}

  async transfer(input: TransferInput): Promise<TransferResult> {
    try {
      this.transport.sendRawAction(buildTransferAction(input));
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
}