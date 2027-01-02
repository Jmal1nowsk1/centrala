import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { Application } from '../src/app/application.js';
import { buildMixMonitorAction } from '../src/recording/recording-message.js';
import { RecordingService } from '../src/recording/recording-service.js';
import { RecordingController } from '../src/rest/recording-controller.js';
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

test('buildMixMonitorAction: Action: MixMonitor + Channel + File (+ opcjonalny Mix)', () => {
  const action = buildMixMonitorAction({ channel: 'PJSIP/101', file: 'recording.wav' });
  assert.match(action, /^Action: MixMonitor\r\n/);
  assert.match(action, /Channel: PJSIP\/101/);
  assert.match(action, /File: recording\.wav/);
  assert.ok(!action.includes('Mix:'), 'brak Mix domyślnie — sterujemy domyślnym zachowaniem Asteriska');
  assert.ok(action.endsWith('\r\n\r\n'), 'akcja kończy się podwójnym CRLF');
});

test('buildMixMonitorAction: mix=both jawny dodaje linię Mix', () => {
  const action = buildMixMonitorAction({ channel: 'PJSIP/102', file: 'call.wav', mix: 'both' });
  assert.match(action, /Mix: both/);
});

test('RecordingService: startRecording wysyła MixMonitor i zwraca ok:true', async () => {
  const transport = new FakeTransport();
  const service = new RecordingService(transport);
  const result = await service.startRecording({ channel: 'PJSIP/101', file: 'recording.wav' });
  assert.equal(result.ok, true);
  assert.equal(result.channel, 'PJSIP/101');
  assert.equal(result.file, 'recording.wav');
  assert.match(transport.lastAction ?? '', /Action: MixMonitor/);
  assert.match(transport.lastAction ?? '', /File: recording\.wav/);
});

test('RecordingService: awaria transportu gaszona — ok:false bez wyjątku (AGENTS.md)', async () => {
  const transport = new FakeTransport();
  transport.shouldThrow = true;
  const service = new RecordingService(transport);
  const result = await service.startRecording({ channel: 'PJSIP/101', file: 'recording.wav' });
  assert.equal(result.ok, false);
});

test('RestServer trasuje POST /api/v1/calls/record do RecordingController', async () => {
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
    new RecordingController(new RecordingService(transport)),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/record`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', file: 'recording.wav' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; channel: string; file: string };
    assert.equal(body.ok, true);
    assert.equal(body.channel, 'PJSIP/101');
    assert.equal(body.file, 'recording.wav');
    assert.match(transport.lastAction ?? '', /Action: MixMonitor/);
  } finally {
    server.close();
  }
});

test('RecordingController: niepoprawny JSON -> 400 invalid_json', async () => {
  const controller = new RecordingController(new RecordingService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.startRecording(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/record`, { method: 'POST', body: 'not-json{' });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'invalid_json');
  } finally {
    server.close();
  }
});

test('RecordingController: niebezpieczna nazwa pliku (ścieżka) -> 400 validation_failed', async () => {
  const controller = new RecordingController(new RecordingService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.startRecording(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/calls/record`, {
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

test('Application: POST /api/v1/calls/record trafia do fake AMI (e2e przez fake server)', async () => {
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
    const res = await fetch(`${base}/api/v1/calls/record`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'PJSIP/101', file: 'recording.wav' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; file: string };
    assert.equal(body.ok, true);
    assert.equal(body.file, 'recording.wav');
    // Akcja trafia do fake AMI asynchronicznie (po nawiązaniu połączenia AMI), więc dajemy chwilę na dotarcie.
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.match(received, /Action: MixMonitor/);
    assert.match(received, /File: recording\.wav/);
  } finally {
    await app.stop();
    fakeAmi.close();
  }
});