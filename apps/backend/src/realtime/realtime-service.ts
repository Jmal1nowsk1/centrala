import { toCallState } from './call-state.js';
import type { CallStateEvent } from './call-state.js';
import type { AmiEventRecord } from '../ami/client.js';

export type CallStateHandler = (event: CallStateEvent) => void;

/**
 * Usługa stanu połączeń w czasie rzeczywistym (Etap 2, Socket.IO).
 *
 * Zdarzenia źródłowe (AMI) są edge-triggered — mogą przyjść dwukrotnie lub poza kolejnością (AGENTS.md).
 * Ta warstwa tylko normalizuje i rozgłasza; idempotencja zapisu leży w store'u zdarzeń (PG),
 * a klient frontendowy traktuje powtórzenia jako ignore.
 */
export class RealtimeService {
  private readonly handlers = new Set<CallStateHandler>();

  /** Zwraca funkcję odkupienia subskrypcji (wzorzec onEvent z klientami). */
  subscribe(handler: CallStateHandler): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  /** Normalizuje zdarzenie AMI i rozgłasza je do wszystkich subskrybentów. */
  publish(record: AmiEventRecord): CallStateEvent {
    const state = toCallState(record);
    for (const handler of this.handlers) handler(state);
    return state;
  }
}