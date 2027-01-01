import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { RealtimeService } from './realtime-service.js';

/**
 * Socket.IO = tylko transport (zasada AGENTS.md: awaria frontendu nie przerywa rozmów).
 * Klient nasłuchuje zdarzenia `call-state`; kontroler/logika jest w RealtimeService.
 */
export class SocketIoGateway {
  private io: Server | null = null;
  private unsubscribeRealtime: (() => void) | null = null;

  constructor(
    private readonly realtime: RealtimeService,
    private readonly namespace = '/calls',
  ) {}

  attach(httpServer: HttpServer): void {
    this.io = new Server(httpServer, { path: '/socket.io', cors: { origin: '*' } });
    this.unsubscribeRealtime = this.realtime.subscribe((event) => {
      this.io?.emit('call-state', event);
    });
  }

  async close(): Promise<void> {
    this.unsubscribeRealtime?.();
    this.unsubscribeRealtime = null;
    await this.io?.close();
    this.io = null;
  }
}