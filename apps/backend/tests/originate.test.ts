import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { Application } from '../src/app/application.js';
import { buildOriginateAction } from '../src/calls/originate-message.js';
import { OutboundOriginateService } from '../src/calls/originate-service.js';
import type { AmiActionTransport, OriginateResult } from '../src/calls/originate-service.js';
import { CallsController } from '../src/rest/calls-controller.js';
import { RestServer } from '../src/rest/server.js';
import type { OriginateDispatcher } from '../src/calls/originate-service.js';
import type { OriginateInput } from '../src/calls/originate-message.js';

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

test('buildOriginateAction: generuje poprawny tekst akcji AMI (CRLF, Async: True)', () => {
  const text = buildOriginateAction({ channel: 'PJSIP/101', extension: '101', timeoutSeconds: 30 });
  assert.match(text, /Action: Originate\r\n/);
  assert.match(text, /Channel: PJSIP\/101\r\n/);
  assert.match(text, /Extn: 101\r\n/);
  assert.match(text, /Timeout: 30\r\n/);
  assert.match(text, /Async: True\r\n/);
  assert.ok(text.endsWith('\r\n\r\n'), 'akcja kończy się podwójnym CRLF');
});

test('buildOriginateAction: bez timeoutSeconds pomija linie Timeout', () => {
  const text = buildOriginateAction({ channel: 'PJSIP/102', extension: '102' });
  assert.doesNotMatch(text, /Timeout/);
  assert.match(text, /Channel: PJSIP\/102\r\n/);
});

test('OutboundOriginateService.originate: wysyła zbudowaną akcję i zwraca ok:true', async () => {
  const transport = new FakeTransport();
  const service = new OutboundOriginateService(transport);
  const result = await service.originate({ channel: 'PJSIP/101', extension: '101', timeoutSeconds: 15 });
  assert.equal(result.ok, true);
  assert.match(transport.lastAction ?? '', /^Action: Originate\r\n/);
  assert.match(transport.lastAction ?? '', /Extn: 101/);
});

test('OutboundOriginateService.originate: awaria transportu -> ok:false, bez wyjątku (AGENTS.md)', async () => {
  const transport = new FakeTransport();
  transport.shouldThrow = true;
  const service = new OutboundOriginateService(transport);
  const result = await service.originate({ channel: 'PJSIP/101', extension: '101' });
  assert.equal(result.ok, false);
});

test('RestServer trasuje POST /api/v1/calls/originate do CallsController', async () => {
  const transport = new FakeTransport();
  const rest = new RestServer(
    undefined as unknown as import('../src/rest/events-controller.js').EventsController,
    undefined,
    undefined,
    undefined,
    new CallsController(new OutboundOriginateService(transport)),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/originate`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', extension: '101' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, true);
    assert.match(transport.lastAction ?? '', /Action: Originate/);
    assert.match(transport.lastAction ?? '', /Channel: PJSIP\/101/);
  } finally {
    server.close();
  }
});

test('CallsController: niepoprawny JSON -> 400 invalid_json', async () => {
  const controller = new CallsController(new OutboundOriginateService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.originate(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/originate`, {
      method: 'POST',
      body: 'not-json{',
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'invalid_json');
  } finally {
    server.close();
  }
});

test('CallsController: brak channel -> 400 validation_failed', async () => {
  const controller = new CallsController(new OutboundOriginateService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.originate(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/originate`, {
      method: 'POST',
      body: JSON.stringify({ extension: '101' }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'validation_failed');
  } finally {
    server.close();
  }
});

test('RestServer: awaria wysyłki akcji -> 502 (degradacja, bez wyjątku)', async () => {
  const failingDispatcher: OriginateDispatcher = {
    originate: async (_input: OriginateInput): Promise<OriginateResult> => ({ ok: false }),
  };
  const rest = new RestServer(
    undefined as unknown as import('../src/rest/events-controller.js').EventsController,
    undefined,
    undefined,
    undefined,
    new CallsController(failingDispatcher),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/originate`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', extension: '101' }),
    });
    assert.equal(res.status, 502);
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, false);
  } finally {
    server.close();
  }
});

test('Application: POST /api/v1/calls/originate trafia do fake AMI (e2e przez fake server)', async () => {
  // Fake AMI (TCP): akceptuje połączenie i zapisuje odebrane akcje do zmiennej.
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
    const res = await fetch(`${base}/api/v1/calls/originate`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', extension: '101', timeoutSeconds: 30 }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, true);
    // Akcja trafia do fake AMI asynchronicznie (po nawiązaniu połączenia AMI), więc dajemy jej chwilę na dotarcie.
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.match(received, /Action: Originate/);
    assert.match(received, /Channel: PJSIP\/101/);
    assert.match(received, /Extn: 101/);
    assert.match(received, /Timeout: 30/);
  } finally {
    await app.stop();
    fakeAmi.close();
  }
});