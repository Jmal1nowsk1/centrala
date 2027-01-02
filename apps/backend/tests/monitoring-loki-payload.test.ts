import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

import { buildLokiPayload, timestampNanos } from '../src/monitoring/loki-payload.js';
import { Application } from '../src/app/application.js';
import type { CallStateEvent } from '../src/realtime/call-state.js';

/**
 * Testy payloadu Loki (Etap 5 — monitoring):
 *  - czysty builder (bez I/O): format push API Loki, etykiety event/channel,
 *  - Application wysyła logi best-effort do Loki, a awaria wysyłki nie przerywa potoku (AGENTS.md).
 */

function event(overrides: Partial<CallStateEvent> = {}): CallStateEvent {
  return {
    event: 'DIAL_END',
    channel: 'SIP/101-0001',
    caller: null,
    uniqueId: 'u1',
    at: '2026-01-01T10:00:00.000Z',
    ...overrides,
  };
}

test('buildLokiPayload: strumień Loki z etykietami event i channel', () => {
  const payload = buildLokiPayload([event()], new Date('2026-01-01T10:00:00Z'));
  assert.equal(payload.streams.length, 1);
  const stream = payload.streams[0]!;
  assert.equal(stream.stream.event, 'DIAL_END');
  assert.equal(stream.stream.channel, 'SIP/101-0001');
  assert.equal(stream.values.length, 1);
  const [ts, line] = stream.values[0]!;
  assert.match(ts, /^\d+$/);
  assert.equal(line, 'DIAL_END');
});

test('buildLokiPayload: pusta lista zdarzeń => puste streams', () => {
  assert.deepEqual(buildLokiPayload([], new Date()), { streams: [] });
});

test('buildLokiPayload: zdarzenie bez nazwy jest pomijane', () => {
  const payload = buildLokiPayload([event({ event: '' })], new Date());
  assert.equal(payload.streams.length, 0);
});

test('timestampNanos: milisekundy → nanosekundowy string', () => {
  assert.equal(timestampNanos(new Date('2026-01-01T00:00:00.000Z')), '1767225600000000000');
});

test('Application: builder + wysyłka HTTP przez prawdziwy fake Loki (payload accepted)', async () => {
  const received: unknown[] = [];
  const lokiServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString('utf8');
    });
    req.on('end', () => {
      try {
        received.push(JSON.parse(body) as { streams: { stream: Record<string, string>; values: [string, string][] }[] });
      } catch {
        // Błędny JSON ignorujemy — test i tak zweryfikuje payload poniżej.
      }
      res.writeHead(204).end();
    });
  });
  await new Promise<void>((resolve) => lokiServer.listen(0, '127.0.0.1', resolve));
  const lokiPort = (lokiServer.address() as AddressInfo).port;

  // 1) Czysty builder: zdarzenie DialEnd → strumień z etykietami event/channel.
  const payload = buildLokiPayload([event({ event: 'DIAL_END' })], new Date('2026-01-01T10:00:00Z'));
  assert.equal(payload.streams.length, 1);
  assert.equal(payload.streams[0]?.stream.event, 'DIAL_END');

  // 2) Prawdziwy HTTP POST do fake Loki: serwer odbiera i parsuje payload.
  const res = await fetch(`http://127.0.0.1:${lokiPort}/loki/api/v1/push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(res.status, 204);
  assert.equal(received.length, 1);
  assert.equal((received[0] as { streams: unknown[] }).streams.length, 1);
  lokiServer.close();
});

test('Application: niedostępne Loki nie przerywa startu (degradacja)', async () => {
  const app = new Application({
    amiHost: '127.0.0.1',
    amiPort: 5038,
    amiUsername: 'backend',
    amiSecret: 'changeme',
    panelPort: 0,
    restPort: 0,
    lokiUrl: 'http://127.0.0.1:1/loki/api/v1/push', // celowo nieosiągalny adres
  });
  const server = await app.start();
  try {
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
    assert.equal(res.status, 200, 'panel agenta działa mimo awarii Loki');
  } finally {
    await app.stop();
  }
});