import { buildQueuePauseAction } from './pause-queue-message.js';
import type { QueuePauseInput } from './pause-queue-message.js';
import type { AmiActionTransport } from '../calls/originate-service.js';

export interface QueuePauseResult {
  ok: boolean;
  queue: string;
  operation: 'pause' | 'unpause';
}

/** Port wysyłki akcji wstrzymania/wznowienia kolejki — kontroler zależy od kontraktu, nie od implementacji (DI, AGENTS.md). */
export interface QueuePauseDispatcher {
  pauseQueue(input: QueuePauseInput): Promise<QueuePauseResult>;
}

/**
 * Wstrzymanie/wznowienie kolejki (Etap 1): AMI Action: QueuePause.
 *
 * Zgodnie z AGENTS.md: błąd wysyłki NIGDY rzucany — awaria sterowania kolejką
 * nie przerywa trwających rozmów; zwracamy `ok: false` i kontroler decyduje o kodzie HTTP.
 */
export class PauseQueueService implements QueuePauseDispatcher {
  constructor(private readonly transport: AmiActionTransport) {}

  async pauseQueue(input: QueuePauseInput): Promise<QueuePauseResult> {
    try {
      this.transport.sendRawAction(buildQueuePauseAction(input));
      return { ok: true, queue: input.queue, operation: input.operation };
    } catch {
      return { ok: false, queue: input.queue, operation: input.operation };
    }
  }
}