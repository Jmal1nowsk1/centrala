import dgram from 'node:dgram';
import { buildRegisterRequest, parseSipStatusCode, findHeader, parseDigestChallenge, computeDigestResponse } from './sip-message.js';

export interface SipClientConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  /** Lokalne IP (dla nagłówków From/To/Contact) — w produkcji adres kontenera Asteriska. */
  localIp: string;
  /** Timeout odpowiedzi (ms); bez niego klient wisiałby przy braku odpowiedzi. */
  timeoutMs?: number;
}

export interface SipRegisterResult {
  ok: boolean;
  statusCode: number | null;
  /** Surowa odpowiedź serwera (diagnostyka). */
  response: string;
}

/**
 * Minimalny klient SIP (rejestracja — RFC 3261 §22.2 + Digest RFC 2617).
 *
 * Zgodnie z AGENTS.md: wszystkie błędy są gaszone (zwracane jako ok:false), więc awaria
 * rejestracji nigdy nie propaguje wyjątku w potok telefony. Rejestracja jest idempotentna
 * (max_contacts/remove_existing po stronie AOR), więc ponowny REGISTER po restarcie jest bezpieczny.
 */
export class SipClient {
  private socket: dgram.Socket | null = null;

  constructor(private readonly config: SipClientConfig) {}

  /** Wysyła REGISTER; przy 401 z challenge odpowiada nagłówkiem Authorization (Digest). */
  async register(): Promise<SipRegisterResult> {
    try {
      const socket = this.ensureSocket();
      const first = await this.sendAndReceive(socket, buildRegisterRequest(this.baseRequest(1)));
      const code = parseSipStatusCode(first);
      if (code === 200) return { ok: true, statusCode: 200, response: first };

      const challenge = parseDigestChallenge(findHeader(first, 'WWW-Authenticate'));
      if (code === 401 && challenge !== null) {
        const auth = this.buildAuthorization(challenge.realm, challenge.nonce, challenge.opaque);
        const second = await this.sendAndReceive(socket, buildRegisterRequest({ ...this.baseRequest(2), authorization: auth }));
        return { ok: parseSipStatusCode(second) === 200, statusCode: parseSipStatusCode(second), response: second };
      }
      return { ok: false, statusCode: code, response: first };
    } catch {
      return { ok: false, statusCode: null, response: '' };
    }
  }

  close(): void {
    this.socket?.close();
    this.socket = null;
  }

  /** Buduje nagłówek Authorization (Digest) z odpowiedzi 401. */
  private buildAuthorization(realm: string, nonce: string, opaque?: string): string {
    const uri = `sip:${this.config.username}@${this.config.localIp}:${this.config.port}`;
    const response = computeDigestResponse({
      username: this.config.username,
      password: this.config.password,
      realm,
      nonce,
      uri,
      method: 'REGISTER',
    });
    const parts = [`Digest username="${this.config.username}"`, `realm="${realm}"`, `nonce="${nonce}"`, `uri="${uri}"`, `response=${response}`];
    if (opaque !== undefined) parts.push(`opaque="${opaque}"`);
    return parts.join(', ');
  }

  private baseRequest(cseq: number): { uri: string; from: string; to: string; callId: string; cseq: number } {
    const host = `${this.config.localIp}:${this.config.port}`;
    return {
      uri: `sip:${this.config.username}@${host}`,
      from: `<sip:${this.config.username}@${host}>`,
      to: `<sip:${this.config.username}@${host}>`,
      callId: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      cseq,
    };
  }

  private async sendAndReceive(socket: dgram.Socket, message: string): Promise<string> {
    const timeoutMs = this.config.timeoutMs ?? 2000;
    return new Promise<string>((resolve) => {
      const timer = setTimeout(() => {
        cleanup();
        resolve('');
      }, timeoutMs);
      const onData = (data: Buffer): void => {
        cleanup();
        resolve(data.toString('utf8'));
      };
      const onClose = (): void => {
        cleanup();
        resolve('');
      };
      const cleanup = (): void => {
        clearTimeout(timer);
        socket.removeListener('message', onData);
        socket.removeListener('close', onClose);
      };
      socket.once('message', onData);
      socket.once('close', onClose);
      socket.send(message, 0, Buffer.byteLength(message), this.config.port, this.config.host, (err: NodeJS.ErrnoException | null) => {
        if (err !== null) {
          cleanup();
          resolve('');
        }
      });
    });
  }

  private ensureSocket(): dgram.Socket {
    if (this.socket === null) this.socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    return this.socket;
  }
}