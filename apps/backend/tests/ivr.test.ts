import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { Application } from '../src/app/application.js';
import { resolveIvrSelection, renderIvrMenuText } from '../src/ivr/ivr-menu.js';
import { IvrNavigationService } from '../src/ivr/ivr-navigation-service.js';
import { OutboundOriginateService } from '../src/calls/originate-service.js';
import type { AmiActionTransport, OriginateDispatcher } from '../src/calls/originate-service.js';
import { IvrController } from '../src/rest/ivr-controller.js';
import { RestServer } from '../src/rest/server.js';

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

const menu = [
  { digit: '1', destination: 'sales', label: 'Sprzedaż' },
  { digit: '2', destination: 'support', label: 'Wsparcie' },
];

test('resolveIvrSelection: cyfra 1 -> matched, destination sales', () => {
  const r = resolveIvrSelection({ options: menu, pressed: '1' });
  assert.equal(r.kind, 'matched');
  if (r.kind === 'matched') {
    assert.equal(r.digit, '1');
    assert.equal(r.destination, 'sales');
    assert.equal(r.label, 'Sprzedaż');
  }
});

test('resolveIvrSelection: bierze ostatnią cyfrę z sekwencji (np. "12" -> 2)', () => {
  const r = resolveIvrSelection({ options: menu, pressed: '12' });
  assert.equal(r.kind, 'matched');
  if (r.kind === 'matched') assert.equal(r.destination, 'support');
});

test('resolveIvrSelection: cyfra spoza menu -> unknown_digit', () => {
  const r = resolveIvrSelection({ options: menu, pressed: '9' });
  assert.equal(r.kind, 'unknown_digit');
  if (r.kind === 'unknown_digit') assert.equal(r.digit, '9');
});

test('renderIvrMenuText: deterministyczny tekst menu (sortowany wg wejścia, z labelami)', () => {
  const text = renderIvrMenuText(menu);
  assert.match(text, /1\. Sprzedaż/);
  assert.match(text, /2\. Wsparcie/);
  assert.equal(renderIvrMenuText(menu), text, 'render jest deterministyczny');
});

test('IvrNavigationService: matched -> originate z destination jako Extn', async () => {
  const transport = new FakeTransport();
  const service = new IvrNavigationService(new OutboundOriginateService(transport));
  const result = await service.navigate({ channel: 'PJSIP/101', options: menu, pressed: '1' });
  assert.equal(result.ok, true);
  assert.equal(result.matched, true);
  assert.equal(result.destination, 'sales');
  assert.match(transport.lastAction ?? '', /Action: Originate/);
  assert.match(transport.lastAction ?? '', /Extn: sales/);
});

test('IvrNavigationService: unknown digit -> ok:false, matched:false, bez wyjątku', async () => {
  const transport = new FakeTransport();
  const service = new IvrNavigationService(new OutboundOriginateService(transport));
  const result = await service.navigate({ channel: 'PJSIP/101', options: menu, pressed: '9' });
  assert.equal(result.ok, false);
  assert.equal(result.matched, false);
  assert.equal(transport.lastAction, null, 'brak akcji przy nieznanej cyfrze');
});

test('IvrNavigationService: awaria transportu -> ok:false bez wyjątku (AGENTS.md)', async () => {
  const transport = new FakeTransport();
  transport.shouldThrow = true;
  const service = new IvrNavigationService(new OutboundOriginateService(transport));
  const result = await service.navigate({ channel: 'PJSIP/101', options: menu, pressed: '1' });
  assert.equal(result.ok, false);
});

test('RestServer trasuje POST /api/v1/ivr/navigate do IvrController', async () => {
  const transport = new FakeTransport();
  const rest = new RestServer(
    undefined as unknown as import('../src/rest/events-controller.js').EventsController,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    new IvrController(new IvrNavigationService(new OutboundOriginateService(transport))),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/ivr/navigate`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', options: menu, pressed: '2' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; matched: boolean; destination: string | null };
    assert.equal(body.ok, true);
    assert.equal(body.matched, true);
    assert.equal(body.destination, 'support');
    assert.match(transport.lastAction ?? '', /Extn: support/);
  } finally {
    server.close();
  }
});

test('IvrController: niepoprawny JSON -> 400 invalid_json', async () => {
  const controller = new IvrController(new IvrNavigationService(new OutboundOriginateService(new FakeTransport())));
  const { server, port } = await startServer((req, res) => void controller.navigate(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/ivr/navigate`, { method: 'POST', body: 'not-json{' });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'invalid_json');
  } finally {
    server.close();
  }
});

test('IvrController: cyfra spoza definicji opcji -> validation_failed', async () => {
  const controller = new IvrController(new IvrNavigationService(new OutboundOriginateService(new FakeTransport())));
  const { server, port } = await startServer((req, res) => void controller.navigate(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/ivr/navigate`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', options: [{ digit: 'x', destination: 'sales' }], pressed: 'x' }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'validation_failed');
  } finally {
    server.close();
  }
});

test('Application: POST /api/v1/ivr/navigate trafia do fake AMI (e2e przez fake server)', async () => {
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
    const res = await fetch(`${base}/api/v1/ivr/navigate`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', options: menu, pressed: '1' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; matched: boolean; destination: string | null };
    assert.equal(body.ok, true);
    assert.equal(body.matched, true);
    assert.equal(body.destination, 'sales');
    // Akcja trafia do fake AMI asynchronicznie (po nawiązaniu połączenia AMI), więc dajemy chwilę na dotarcie.
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.match(received, /Action: Originate/);
    assert.match(received, /Extn: sales/);
  } finally {
    await app.stop();
    fakeAmi.close();
  }
});
