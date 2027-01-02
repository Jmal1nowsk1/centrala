import { test } from 'node:test';
import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import type { Socket } from 'node:dgram';
import { SipClient } from '../src/sip/sip-client.js';
import { parseSipStatusCode, findHeader } from '../src/sip/sip-message.js';

/**
 * Fake SIP server (UDP) — symuluje Asterisk PJSIP:
 * pierwszy REGISTER -> 401 z Digest challenge; REGISTER z poprawnym Authorization -> 200.
 */
class FakeSipServer {
  private socket: dgram.Socket | null = null;
  public receivedRegisters = 0;

  async start(): Promise<number> {
    const socket = dgram.createSocket('udp4');
    this.socket = socket;
    socket.on('message', (msg: Buffer, rinfo: dgram.RemoteInfo) => {
      const text = msg.toString('utf8');
      if (!text.startsWith('REGISTER')) return;
      this.receivedRegisters += 1;
      const hasAuth = findHeader(text, 'Authorization') !== null;
      if (!hasAuth) {
        socket.send(
          'SIP/2.0 401 Unauthorized\r\n' +
            'WWW-Authenticate: Digest realm="asterisk", nonce="abc123", opaque="op"\r\n' +
            'Content-Length: 0\r\n\r\n',
          0,
          Buffer.byteLength('SIP/2.0 401 Unauthorized\r\n' +
            'WWW-Authenticate: Digest realm="asterisk", nonce="abc123", opaque="op"\r\n' +
            'Content-Length: 0\r\n\r\n'),
          rinfo.port,
          rinfo.address,
        );
        return;
      }
      const ok200 = 'SIP/2.0 200 OK\r\nContent-Length: 0\r\n\r\n';
      socket.send(ok200, 0, Buffer.byteLength(ok200), rinfo.port, rinfo.address);
    });
    await new Promise<void>((resolve) => socket.bind(0, '127.0.0.1', resolve));
    const addr = socket.address();
    if (addr === null || typeof addr === 'string') throw new Error('brak adresu');
    return typeof addr === 'object' ? addr.port : 0;
  }

  stop(): void {
    this.socket?.close();
    this.socket = null;
  }
}

test('SipClient.register: pełny przebieg 401 -> Authorization -> 200', async () => {
  const server = new FakeSipServer();
  const port = await server.start();
  const client = new SipClient({ host: '127.0.0.1', port, username: '101', password: 'secret101', localIp: '127.0.0.1', timeoutMs: 3000 });
  try {
    const result = await client.register();
    assert.equal(result.ok, true, 'oczekiwano 200 OK');
    assert.equal(result.statusCode, 200);
    assert.match(result.response, /SIP\/2\.0 200/);
    assert.equal(server.receivedRegisters, 2, 'REGISTER + REGISTER z Authorization');
  } finally {
    client.close();
    server.stop();
  }
});

test('SipClient.register: brak odpowiedzi (timeout) -> ok:false, bez wyjątku', async () => {
  const client = new SipClient({ host: '127.0.0.1', port: 59999, username: '101', password: 'x', localIp: '127.0.0.1', timeoutMs: 300 });
  try {
    const result = await client.register();
    assert.equal(result.ok, false);
    assert.equal(result.statusCode, null);
  } finally {
    client.close(); // inaczej otwarty gniazdo UDP trzyma event loop i test wisi
  }
});

test('SipClient.register: 401 bez poprawnego Authorization -> ok:false (nie 200)', async () => {
  // Serwer wysyła 401, ale klient nie odsyła auth w drugiej próbie — wymuszamy scenariusz
  // przez serwer, który zwraca 401 także na REGISTER z Authorization.
  const socket = dgram.createSocket('udp4');
  socket.on('message', (msg: Buffer, rinfo: dgram.RemoteInfo) => {
    const body = 'SIP/2.0 401 Unauthorized\r\nWWW-Authenticate: Digest realm="r", nonce="n"\r\nContent-Length: 0\r\n\r\n';
    socket.send(body, 0, Buffer.byteLength(body), rinfo.port, rinfo.address);
  });
  await new Promise<void>((resolve) => socket.bind(0, '127.0.0.1', resolve));
  const addr = socket.address();
  const port = typeof addr === 'object' && addr !== null ? addr.port : 0;
  const client = new SipClient({ host: '127.0.0.1', port, username: '101', password: 'secret101', localIp: '127.0.0.1', timeoutMs: 1500 });
  try {
    const result = await client.register();
    assert.equal(result.ok, false, 'zły sekret nie daje 200');
    assert.equal(parseSipStatusCode(result.response), 401);
  } finally {
    client.close();
    socket.close();
  }
});

test('SipClient: register() nigdy nie rzuca wyjątkiem (degradacja, AGENTS.md)', async () => {
  // Port bez serwora — gniazdo nie dostanie odpowiedzi; register() ma zwrócić ok:false, nie rzucić.
  const client = new SipClient({ host: '127.0.0.1', port: 1, username: '101', password: 'x', localIp: '127.0.0.1', timeoutMs: 300 });
  const result = await client.register();
  assert.equal(result.ok, false);
  client.close();
});