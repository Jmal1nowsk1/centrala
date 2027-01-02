import { SipClient } from './sip-client.js';
import type { SipRegisterResult } from './sip-client.js';

export interface SoftphoneRegistrationInput {
  /** Numer/extensions, np. "101". */
  extension: string;
  /** Hasło endpointu PJSIP. */
  password: string;
}

export interface SoftphoneRegistrationResult {
  ok: boolean;
  statusCode: number | null;
}

/**
 * Rejestracja softphone'a (Etap 1, pending item).
 *
 * Logika biznesowa rejestracji PJSIP — deleguje do SipClient (UDP + Digest RFC 7616).
 * Zgodnie z AGENTS.md: błąd rejestracji NIGDY nie rzucany — awaria rejestracji nie przerywa rozmów.
 */
export class SoftphoneRegistrationService {
  constructor(private readonly sipHost: string, private readonly sipPort: number) {}

  async register(input: SoftphoneRegistrationInput): Promise<SoftphoneRegistrationResult> {
    const client = new SipClient({
      host: this.sipHost,
      port: this.sipPort,
      username: input.extension,
      password: input.password,
      localIp: this.sipHost,
    });
    try {
      const result: SipRegisterResult = await client.register();
      return { ok: result.ok, statusCode: result.statusCode };
    } catch {
      return { ok: false, statusCode: null };
    } finally {
      client.close();
    }
  }
}