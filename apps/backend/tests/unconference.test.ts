import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { Application } from '../src/app/application.js';
import { buildUnconferenceAction, UNCONERENCE_CONTEXT } from '../src/calls/unconference-message.js';
import { UnconferenceService } from '../src/calls/unconference-service.js';
import { UnconferenceController } from '../src/rest/unconference-controller.js';
import { RestServer } from '../src/rest/server.js';
import type { AmiActionTransport } from '../src/calls/originate-service.js';

/** Fake transport AMI: przechwytuje wysłany tekst akcji (kontroler = transport, więc testujemy kontrakt). */
class FakeTransport implements AmiActionTransport {
  public lastAction: string | null = null;
  public shouldThrow = false;

  sendRawAction(actionText: string): void {
    if (this.shouldThrow) throw new Error('AMI write failed');
    this.lastAction = actionText;
  }
}

function startServer(handler: (req: http.IncomingMessage, res: http.ServerResponse) => void): Promise<{ server: http.Server; port: number }> {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr !== null ? addr.port : 0;
      resolve({ server, port });
    });
  });
}

test('buildUnconferenceAction: Action: Redirect do kontekstu unconference (CRLF, podwójny koniec)', () => {
  const action = buildUnconferenceAction({ channel: 'PJSIP/101' });
  assert.match(action, /^Action: Redirect\r\n/);
  assert.match(action, /Channel: PJSIP\/101/);
  assert.match(action, /Context: unconference/);
  assert.ok(!/Exten:/.test(action), 'bez targetu brak linii Exten');
  assert.ok(action.endsWith('\r\n\r\n'), 'akcja kończy się podwójnym CRLF');
});

test('buildUnconferenceAction: z targetem dodaje Exten', () => {
  const action = buildUnconferenceAction({ channel: 'SIP/102', target: '101' });
  assert.match(action, /Context: unconference/);
  assert.match(action, /Exten: 101/);
});

test('buildUnconferenceAction: kontekst unconference jest stały', () => {
  assert.equal(UNCONERENCE_CONTEXT, 'unconference');
  const action = buildUnconferenceAction({ channel: 'PJSIP/101' });
  assert.match(action, /Context: unconference/);
});

test('UnconferenceService: opuszczenie konference wysyła Redirect do kontekstu unconference i zwraca ok:true', async () => {
  const transport = new FakeTransport();
  const service = new UnconferenceService(transport);
  const result = await service.leaveConference({ channel: 'PJSIP/101' });
  assert.equal(result.ok, true);
  assert.match(transport.lastAction ?? '', /Action: Redirect/);
  assert.match(transport.lastAction ?? '', /Context: unconference/);
});

test('UnconferenceService: awaria transportu gaszona — ok:false bez wyjątku (AGENTS.md)', async () => {
  const transport = new FakeTransport();
  transport.shouldThrow = true;
  const service = new UnconferenceService(transport);
  const result = await service.leaveConference({ channel: 'PJSIP/101' });
  assert.equal(result.ok, false);
});

test('RestServer trasuje POST /api/v1/calls/unconference do UnconferenceController', async () => {
  const transport = new FakeTransport();
  const rest = new RestServer(
    undefined as unknown as import('../src/rest/events-controller.js').EventsController,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    new UnconferenceController(new UnconferenceService(transport)),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/unconference`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, true);
    assert.match(transport.lastAction ?? '', /Action: Redirect/);
    assert.match(transport.lastAction ?? '', /Context: unconference/);
  } finally {
    server.close();
  }
});

test('UnconferenceController: niepoprawny JSON -> 400 invalid_json', async () => {
  const controller = new UnconferenceController(new UnconferenceService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.unconference(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/unconference`, { method: 'POST', body: 'not-json{' });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'invalid_json');
  } finally {
    server.close();
  }
});

test('UnconferenceController: brak channel -> 400 validation_failed', async () => {
  const controller = new UnconferenceController(new UnconferenceService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.unconference(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/unconference`, {
      method: 'POST',
      body: JSON.stringify({ target: '101' }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'validation_failed');
  } finally {
    server.close();
  }
});

test('Application: POST /api/v1/calls/unconference trafia do fake AMI (e2e przez fake server)', async () => {
  let received = '';
  const fakeAmi = net.createServer((socket) => {
    socket.setEncoding('utf8');
    socket.on('data', (chunk: string) => {
      received += chunk;
    });
    socket.on('error', () => {});
  });
  await new Promise<void>((resolve) => fakeAmi.listen(0, '127.0.0.1', resolve));
  const addr = fakeAmi.address();
  const amiPort = typeof addr === 'object' && addr !== null ? addr.port : 0;

  const app = new Application({
    amiHost: '127.0.0.1',
    amiPort,
    amiUsername: 'backend',
    amiSecret: 'changeme',
    panelPort: 0,
    restPort: 0,
  });
  const server = await app.start();
  const httpAddr = server.address();
  const base = `http://127.0.0.1:${typeof httpAddr === 'object' && httpAddr !== null ? httpAddr.port : 0}`;
  try {
    const res = await fetch(`${base}/api/v1/calls/unconference`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, true);
    // Akcja trafia do fake AMI asynchronicznie (po nawiązaniu połączenia AMI), więc dajemy chwilę na dotarcie.
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.match(received, /Action: Redirect/);
    assert.match(received, /Context: unconference/);
  } finally {
    await app.stop();
    fakeAmi.close();
  }
});