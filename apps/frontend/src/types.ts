/**
 * Kontrakt zdarzenia realtime (spójny z apps/backend/src/realtime/call-state.ts).
 * Frontend zależy od stable JSON contract, nie od surowych nagłówków AMI.
 */
export interface CallStateEvent {
  event: string;
  channel: string | null;
  caller: string | null;
  uniqueId: string | null;
  at: string;
}