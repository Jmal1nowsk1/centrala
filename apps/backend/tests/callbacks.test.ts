import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { Application } from '../src/app/application.js';
import { buildCallbackOriginateAction } from '../src/callbacks/callback-message.js';
import { CallbackService } from '../src/callbacks/callback-service.js';
import { CallbacksController } from '../src/rest/callbacks-controller.js';
import { OutboundOriginateService } from '../src/calls/originate-service.js';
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

test('buildCallbackOriginateAction: Action: Originate + Channel + Extn (kolejka) + Timeout', () => {
  const action = buildCallbackOriginateAction({ channel: 'PJSIP/101', queue: 'sales', timeoutSeconds: 30 });
  assert.match(action, /^Action: Originate\r\n/);
  assert.match(action, /Channel: PJSIP\/101/);
  assert.match(action, /Extn: sales/);
  assert.match(action, /Timeout: 30/);
  assert.match(action, /Async: True/);
  assert.ok(action.endsWith('\r\n\r\n'), 'akcja kończy się podwójnym CRLF');
});

test('buildCallbackOriginateAction: bez timeoutSeconds — brak linii Timeout', () => {
  const action = buildCallbackOriginateAction({ channel: 'PJSIP/102', queue: 'support' });
  assert.ok(!action.includes('Timeout:'));
});

test('CallbackService: requestCallback wysyła Originate i zwraca ok:true', async () => {
  const transport = new FakeTransport();
  const service = new CallbackService(transport);
  const result = await service.requestCallback({ channel: 'PJSIP/101', queue: 'sales' });
  assert.equal(result.ok, true);
  assert.equal(result.channel, 'PJSIP/101');
  assert.equal(result.queue, 'sales');
  assert.match(transport.lastAction ?? '', /Action: Originate/);
  assert.match(transport.lastAction ?? '', /Extn: sales/);
});

test('CallbackService: awaria transportu gaszona — ok:false bez wyjątku (AGENTS.md)', async () => {
  const transport = new FakeTransport();
  transport.shouldThrow = true;
  const service = new CallbackService(transport);
  const result = await service.requestCallback({ channel: 'PJSIP/101', queue: 'sales' });
  assert.equal(result.ok, false);
});

test('RestServer trasuje POST /api/v1/callbacks/request do CallbacksController', async () => {
  const transport = new FakeTransport();
  const rest = new RestServer(
    undefined as unknown as import('../src/rest/events-controller.js').EventsController,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    new CallbacksController(new CallbackService(transport)),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/callbacks/request`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', queue: 'sales' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; channel: string; queue: string };
    assert.equal(body.ok, true);
    assert.equal(body.channel, 'PJSIP/101');
    assert.equal(body.queue, 'sales');
    assert.match(transport.lastAction ?? '', /Action: Originate/);
  } finally {
    server.close();
  }
});

test('CallbacksController: niepoprawny JSON -> 400 invalid_json', async () => {
  const controller = new CallbacksController(new CallbackService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.requestCallback(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/callbacks/request`, { method: 'POST', body: 'not-json{' });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'invalid_json');
  } finally {
    server.close();
  }
});

test('CallbacksController: brak queue -> 400 validation_failed', async () => {
  const controller = new CallbacksController(new CallbackService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.requestCallback(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/callbacks/request`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101' }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'validation_failed');
  } finally {
    server.close();
  }
});

test('Application: POST /api/v1/callbacks/request trafia do fake AMI (e2e przez fake server)', async () => {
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
    const res = await fetch(`${base}/api/v1/callbacks/request`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', queue: 'sales' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; queue: string };
    assert.equal(body.ok, true);
    assert.equal(body.queue, 'sales');
    // Akcja trafia do fake AMI asynchronicznie (po nawiązaniu połączenia AMI), więc dajemy chwilę na dotarcie.
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.match(received, /Action: Originate/);
    assert.match(received, /Extn: sales/);
  } finally {
    await app.stop();
    fakeAmi.close();
  }
});