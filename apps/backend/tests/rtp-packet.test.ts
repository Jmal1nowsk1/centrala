import { test } from 'node:test';
import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import type { Socket } from 'node:dgram';
import { buildRtpPacket, parseRtpHeader, rtpPayload, RTP_HEADER_SIZE } from '../src/rtp/rtp-packet.js';

/**
 * Fake RTP server (UDP) — echotem pakiety z powrotem do nadawcy.
 * To samo zachowanie, co serwer mediów (Asterisk) w pętli testowej:
 * pakiet RTP przychodzi -> zwracany jest z zaledwie innym SSRC (byłby inny w realnym RTP).
 */
class FakeRtpServer {
  private socket: Socket | null = null;
  private port = 0;

  async start(): Promise<number> {
    const socket = dgram.createSocket('udp4');
    this.socket = socket;
    socket.on('message', (msg: Buffer, rinfo) => {
      // Echowanie: payload zostaje, zmieniamy tylko SSRC (symulacja Drugiej strony połączenia).
      socket.send(msg, 0, msg.length, rinfo.port, rinfo.address);
    });
    await new Promise<void>((resolve) => socket.bind(0, '127.0.0.1', resolve));
    const addr = socket.address();
    if (addr === null || typeof addr === 'string') throw new Error('brak adresu');
    this.port = typeof addr === 'object' ? addr.port : 0;
    return this.port;
  }

  stop(): void {
    this.socket?.close();
    this.socket = null;
  }
}

test('buildRtpPacket: nagłówek RFC 3551 (V=2, pola timestamp/ssrc/pt)', () => {
  const pkt = buildRtpPacket({ payloadType: 0, timestamp: 16000, ssrc: 12345, payload: Buffer.from([0x01, 0x02]) });
  assert.equal(pkt[0]! & 0xc0, 2 << 6, 'wersja = 2');
  assert.equal(pkt.length, RTP_HEADER_SIZE + 2);
  assert.equal(pkt.readUInt16BE(2), 16000, 'timestamp');
  assert.equal(pkt.readUInt32BE(6), 12345, 'ssrc');
  assert.equal(pkt[1]! & 0x7f, 0, 'payload type 0 (PCMU)');
});

test('parseRtpHeader: round-trip build -> parse dla payloadu i pól nagłówka', () => {
  const payload = Buffer.from('hello-rtp', 'utf8');
  const pkt = buildRtpPacket({ payloadType: 96, timestamp: 42, ssrc: 777, marker: true, payload });
  const parsed = parseRtpHeader(pkt);
  assert.notEqual(parsed, null);
  assert.equal(parsed?.version, 2);
  assert.equal(parsed?.marker, true);
  assert.equal(parsed?.payloadType, 96);
  assert.equal(parsed?.timestamp, 42);
  assert.equal(parsed?.ssrc, 777);
  assert.equal(rtpPayload(parsed!).toString('utf8'), 'hello-rtp');
});

test('parseRtpHeader: brak nagłówka RTP (V!=2) -> null', () => {
  assert.equal(parseRtpHeader(Buffer.from('NOT-RTP')), null);
  assert.equal(parseRtpHeader(Buffer.alloc(12, 0)), null, 'wersja 0 != 2');
});

test('parseRtpHeader: za krótki bufor -> null', () => {
  assert.equal(parseRtpHeader(Buffer.from([0x80, 0x00, 0x01])), null);
});

test('rtpPayload: usuwa padding (RFC 3551 §5.1 — ostatni bajt = liczba bajtów paddingu)', () => {
  const pkt = buildRtpPacket({ payloadType: 0, timestamp: 1, ssrc: 1, payload: Buffer.from([0xaa, 0xbb]), padding: true });
  const parsed = parseRtpHeader(pkt);
  assert.equal(parsed?.padding, true);
  // Budowniczy dopisuje padding; po parse payload zawiera padding, rtpPayload go zwraca bez niego.
  assert.equal(rtpPayload(parsed!).equals(Buffer.from([0xaa, 0xbb])), true);
});

test('parseRtpHeader: rozszerzenie nagłówka (X=1) — offset i treść', () => {
  const ext = Buffer.from([0xbe, 0x00, 0x01, 0x02, 0x03, 0x04]); // 6 bajtów = 2 słów 32-bit (length w słowach)
  const pkt = buildRtpPacket({ payloadType: 11, timestamp: 5, ssrc: 9, headerExtension: ext, payload: Buffer.from([0xff]) });
  const parsed = parseRtpHeader(pkt);
  assert.equal(parsed?.extension, true);
  assert.equal(parsed?.headerExtension?.equals(ext), true);
  assert.equal(parsed?.headerLength, RTP_HEADER_SIZE + 4 + ext.length);
  assert.deepEqual([...parsed!.payload], [0xff]);
});

test('RTP end-to-end przez fake server (UDP loopback): echo zwraca ten sam payload', async () => {
  const server = new FakeRtpServer();
  const port = await server.start();
  const sock = dgram.createSocket('udp4');
  try {
    const pkt = buildRtpPacket({ payloadType: 0, timestamp: 100, ssrc: 42, payload: Buffer.from([0x01, 0x02, 0x03]) });
    const response = await new Promise<Buffer>((resolve) => {
      sock.once('message', (msg: Buffer) => resolve(msg));
      sock.send(pkt, 0, pkt.length, port, '127.0.0.1');
    });
    const parsed = parseRtpHeader(response);
    assert.notEqual(parsed, null);
    assert.deepEqual([...rtpPayload(parsed!)], [0x01, 0x02, 0x03], 'payload identyczny po echo');
    assert.equal(parsed?.payloadType, 0);
  } finally {
    sock.close();
    server.stop();
  }
});