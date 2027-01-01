import { z } from 'zod';

/**
 * Typy AMI (Asterisk Manager Interface).
 * Parser zwraca surowe wiadomości; walidacja semantyczna przez zod.
 */

export const amiHeaderSchema = z.record(z.string());

export type AmiMessage = {
  /** Nagłówki parsowane z bloku "Key: Value" (klucze znormalizowane do camelCase). */
  headers: Record<string, string>;
  /** Treść po pustej linii (zwykle pusta dla zdarzeń AMI). */
  body: string;
};

export const AmiEventName = z.string();

export type AmiEvent = AmiMessage & { event: string };

export function parseAsteriskEvent(message: AmiMessage): AmiEvent | null {
  const name = message.headers['Event'] ?? message.headers['event'];
  if (name === undefined) return null;
  return { ...message, event: name };
}

/**
 * Zdarzenia, które nasuwają się w app_queue / dialplanie i chcemy trzymać w bazie.
 * Idempotencja: (event, uniqueid) — unikalny klucz w Postgres (ON CONFLICT DO NOTHING).
 */
export const interestingEvents = [
  'DIAL_START',
  'DIAL_END',
  'CALL_ANSWER',
  'CALL',
  'USERNOTICE',
  'BRIDGE',
  'EXTENSION_STATE',
] as const;

export function isInterestingEvent(event: string): boolean {
  return (interestingEvents as readonly string[]).includes(event);
}