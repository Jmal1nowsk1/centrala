import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { renderAgentPanel, renderEventRow } from '../src/page.js';
import { FrontendServer } from '../src/server.js';
import type { CallStateEvent } from '../src/types.js';

function event(overrides: Partial<CallStateEvent> = {}): CallStateEvent {
  return {
    event: 'DIAL_START',
    channel: 'SIP/101-0000001',
    caller: '101',
    uniqueId: 'u1',
    at: '2026-01-01T10:00:00.000Z',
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

test('renderEventRow escapuje HTML (zabezpieczenie przed XSS w nazwach zdarzeń)', () => {
  const html = renderEventRow(event({ event: '<script>alert(1)</script>', caller: '"><img onerror=1>' }));
  assert.ok(!html.includes('<script>alert'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&quot;'));
});

test('renderAgentPanel renderuje listę zdarzeń i kontrakt Socket.IO', () => {
  const html = renderAgentPanel([event()]);
  assert.ok(html.includes('DIAL_START'));
  assert.ok(html.includes('SIP/101-0000001'));
  assert.ok(html.includes('id="call-events"'));
  assert.ok(html.includes("socket.on('call-state'"));
});

test('FrontendServer: GET / zwraca HTML panelu (prawdziwy serwer HTTP)', async () => {
  const server = new FrontendServer(async () => [event()]);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');
  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /text\/html/);
    const body = await response.text();
    assert.ok(body.includes('DIAL_START'));
  } finally {
    httpServer.close();
  }
});

test('FrontendServer: nieznana ścieżka zwraca 404 JSON', async () => {
  const server = new FrontendServer(async () => []);
  const httpServer = await server.start(0);
  const addr = httpServer.address();
  assert.ok(addr !== null && typeof addr === 'object');
  try {
    const response = await fetch(`http://127.0.0.1:${addr.port}/nope`);
    assert.equal(response.status, 404);
    const payload = (await response.json()) as { error: string };
    assert.equal(payload.error, 'not_found');
  } finally {
    httpServer.close();
  }
});