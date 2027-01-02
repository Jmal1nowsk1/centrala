import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { Application } from '../src/app/application.js';
import { buildStopRecordingAction } from '../src/recording/stop-recording-message.js';
import { StopRecordingService } from '../src/recording/stop-recording-service.js';
import { StopRecordingController } from '../src/rest/stop-recording-controller.js';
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

test('buildStopRecordingAction: Action: StopMixMonitor + Channel (+ opcjonalny File)', () => {
  const action = buildStopRecordingAction({ channel: 'PJSIP/101' });
  assert.match(action, /^Action: StopMixMonitor\r\n/);
  assert.match(action, /Channel: PJSIP\/101/);
  assert.ok(!action.includes('File:'), 'brak File domyślnie — zatrzymujemy wszystkie strumienie kanału');
  assert.ok(action.endsWith('\r\n\r\n'), 'akcja kończy się podwójnym CRLF');
});

test('buildStopRecordingAction: jawny file dodaje linię File', () => {
  const action = buildStopRecordingAction({ channel: 'PJSIP/102', file: 'call.wav' });
  assert.match(action, /File: call\.wav/);
});

test('StopRecordingService: stopRecording wysyła StopMixMonitor i zwraca ok:true', async () => {
  const transport = new FakeTransport();
  const service = new StopRecordingService(transport);
  const result = await service.stopRecording({ channel: 'PJSIP/101' });
  assert.equal(result.ok, true);
  assert.equal(result.channel, 'PJSIP/101');
  assert.match(transport.lastAction ?? '', /Action: StopMixMonitor/);
  assert.match(transport.lastAction ?? '', /Channel: PJSIP\/101/);
});

test('StopRecordingService: awaria transportu gaszona — ok:false bez wyjątku (AGENTS.md)', async () => {
  const transport = new FakeTransport();
  transport.shouldThrow = true;
  const service = new StopRecordingService(transport);
  const result = await service.stopRecording({ channel: 'PJSIP/101' });
  assert.equal(result.ok, false);
});

test('RestServer trasuje POST /api/v1/calls/stop-record do StopRecordingController', async () => {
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
    new StopRecordingController(new StopRecordingService(transport)),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/stop-record`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; channel: string };
    assert.equal(body.ok, true);
    assert.equal(body.channel, 'PJSIP/101');
    assert.match(transport.lastAction ?? '', /Action: StopMixMonitor/);
  } finally {
    server.close();
  }
});

test('StopRecordingController: niepoprawny JSON -> 400 invalid_json', async () => {
  const controller = new StopRecordingController(new StopRecordingService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.stopRecording(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/stop-record`, { method: 'POST', body: 'not-json{' });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'invalid_json');
  } finally {
    server.close();
  }
});

test('StopRecordingController: niebezpieczna nazwa pliku (ścieżka) -> 400 validation_failed', async () => {
  const controller = new StopRecordingController(new StopRecordingService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.stopRecording(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/stop-record`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', file: '../../etc/passwd' }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'validation_failed');
  } finally {
    server.close();
  }
});

test('Application: POST /api/v1/calls/stop-record trafia do fake AMI (e2e przez fake server)', async () => {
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
    const res = await fetch(`${base}/api/v1/calls/stop-record`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; channel: string };
    assert.equal(body.ok, true);
    assert.equal(body.channel, 'PJSIP/101');
    // Akcja trafia do fake AMI asynchronicznie (po nawiązaniu połączenia AMI), więc dajemy chwilę na dotarcie.
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.match(received, /Action: StopMixMonitor/);
    assert.match(received, /Channel: PJSIP\/101/);
  } finally {
    await app.stop();
    fakeAmi.close();
  }
});