import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import { RealtimeService } from '../src/realtime/realtime-service.js';
import { SocketIoGateway } from '../src/realtime/socket-io-gateway.js';
import { toCallState } from '../src/realtime/call-state.js';
import type { AmiEventRecord } from '../src/ami/client.js';

function amiRecord(overrides: Partial<AmiEventRecord> = {}): AmiEventRecord {
  return {
    eventId: 'DIAL_START:u1',
    event: 'DIAL_START',
    privilegedEvent: true,
    headers: { Channel: 'SIP/101-0000001', Caller: '101', UniqueId: 'u1' },
    receivedAt: new Date('2026-01-01T10:00:00Z'),
    ...overrides,
  };
}

function listen(server: http.Server, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      if (addr === null || typeof addr !== 'object') return reject(new Error('no address'));
      resolve(addr.port);
    });
  });
}

test('toCallState mapuje nagłówki AMI na kontrakt zdarzeń realtime', () => {
  const state = toCallState(amiRecord());
  assert.equal(state.event, 'DIAL_START');
  assert.equal(state.channel, 'SIP/101-0000001');
  assert.equal(state.caller, '101');
  assert.equal(state.uniqueId, 'u1');
  assert.equal(state.at, '2026-01-01T10:00:00.000Z');
});

test('toCallState zwraca null dla brakujących nagłówków (edge-triggered: brak kanału nie crashuje)', () => {
  const state = toCallState(amiRecord({ headers: {} }));
  assert.equal(state.channel, null);
  assert.equal(state.caller, null);
  assert.equal(state.uniqueId, null);
});

test('RealtimeService: subscribe zwraca fungsi odsubskrypcji (idempotentne edge-triggered)', () => {
  const service = new RealtimeService();
  const seen: string[] = [];
  const unsubscribe = service.subscribe((e) => seen.push(e.event));

  service.publish(amiRecord());
  unsubscribe();
  service.publish(amiRecord());

  assert.deepEqual(seen, ['DIAL_START']); // po unsubscribe brak kolejnych
});

test('Socket.IO: klient dostaje call-state po publish (prawdziwy serwer, localhost)', async () => {
  const httpServer = http.createServer();
  const realtime = new RealtimeService();
  const gateway = new SocketIoGateway(realtime);
  gateway.attach(httpServer);
  const port = await listen(httpServer, 0);

  const client: ClientSocket = ioClient(`http://127.0.0.1:${port}`, { transports: ['websocket'] });
  try {
    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve());
      client.once('connect_error', (err) => reject(err));
    });

    const received = new Promise<unknown>((resolve) => client.once('call-state', resolve));
    realtime.publish(amiRecord());

    const payload = (await received) as { event: string; channel: string };
    assert.equal(payload.event, 'DIAL_START');
    assert.equal(payload.channel, 'SIP/101-0000001');
  } finally {
    client.close();
    await gateway.close();
    httpServer.close();
  }
});