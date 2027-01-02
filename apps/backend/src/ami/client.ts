import net from 'node:net';
import { parseFrames } from './parser.js';
import type { AmiMessage } from './types.js';
import type { ParsedFrame } from './parser.js';

export interface AmiClientOptions {
  host: string;
  port: number;
  username: string;
  secret: string;
  /** Wycofywanie reconnectu: ms między próbami, caps na max. */
  reconnectBaseMs?: number;
  reconnectMaxMs?: number;
}

export interface AmiEventRecord {
  eventId: string;
  event: string;
  privilegedEvent: boolean;
  headers: Record<string, string>;
  receivedAt: Date;
}

type EventHandler = (event: AmiEventRecord) => void;

/**
 * Klient AMI (Asterisk Manager Interface).
 *
 * Zasady z AGENTS.md:
 * - Zdarzenia AMI są edge-triggered: mogą przyjść dwukrotnie lub poza kolejnością.
 *   Klient nie deduplikuje sam w pamięci — idempotencja leży warstwie zapisu (PG, event_id).
 * - Reconnect z wykładniczym backoffem; awaria klienta NIE przerywa rozmów w Asterisku.
 */
export class AmiClient {
  private socket: net.Socket | null = null;
  private buffer = '';
  private loggedIn = false;
  private attempts = 0;
  private closed = false;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private readonly handlers = new Set<EventHandler>();

  constructor(private readonly options: AmiClientOptions) {}

  onEvent(handler: EventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  connect(): void {
    if (this.closed) return;
    const { host, port } = this.options;
    const socket = net.createConnection({ host, port }, () => {
      this.loggedIn = true;
      this.attempts = 0;
      this.sendLogin();
    });
    this.socket = socket;
    socket.setEncoding('utf8');
    socket.on('data', (chunk: string) => this.onData(chunk));
    socket.on('close', () => {
      this.loggedIn = false;
      this.socket = null;
      if (!this.closed) this.scheduleReconnect();
    });
    socket.on('error', () => {
      // Błąd gniazda zakończy się eventem 'close' → reconnect. Celowo bez throw.
    });
  }

  private scheduleReconnect(): void {
    const base = this.options.reconnectBaseMs ?? 1000;
    const max = this.options.reconnectMaxMs ?? 30_000;
    const delay = Math.min(base * 2 ** this.attempts, max);
    this.attempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private sendLogin(): void {
    this.write(`Action: Login\r\nUsername: ${this.options.username}\r\nSecret: ${this.options.secret}\r\n\r\n`);
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    const { frames, rest } = parseFrames(this.buffer);
    this.buffer = rest;
    for (const frame of frames) {
      this.handleFrame(frame);
    }
  }

  private handleFrame(frame: ParsedFrame): void {
    const message = frame.message;
    const response = message.headers['Response'];
    if (response !== undefined) return; // potwierdzenie Login/Command — nie jest zdarzeniem
    const name = message.headers['Event'];
    if (name === undefined) return;
    // Idempotencja: event_id deterministyczny z (event, uniqueid).
    // Brak UniqueId (np. FullyBooted) → event sam w sobie jest kluczem.
    const uniqueId = message.headers['UniqueId'];
    const record: AmiEventRecord = {
      eventId: uniqueId !== undefined ? `${name}:${uniqueId}` : name,
      event: name,
      privilegedEvent: true,
      headers: message.headers,
      receivedAt: new Date(),
    };
    for (const handler of this.handlers) handler(record);
  }

  /**
   * Wysyła surowy tekst akcji AMI (np. wygenerowany przez buildOriginateAction) na istniejącym połączeniu.
   * Bez wyjątku: brak gniazda lub błąd zapisu = akcja po prostu nie wychodzi (best-effort, AGENTS.md).
   */
  sendRawAction(actionText: string): void {
    this.write(actionText);
  }

  private write(data: string): void {
    this.socket?.write(data);
  }

  close(): void {
    this.closed = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    // destroy (nie end): przerywa też pending reconnect i zwalnia event loop,
    // żeby proces testowy mógł się poprawnie zakończyć.
    this.socket?.destroy();
    this.socket = null;
  }
}