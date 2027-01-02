import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { Application } from '../src/app/application.js';
import { buildQueuePauseAction } from '../src/queues/pause-queue-message.js';
import { PauseQueueService } from '../src/queues/pause-queue-service.js';
import { PauseQueueController } from '../src/rest/pause-queue-controller.js';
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

test('buildQueuePauseAction: Action: QueuePause + Queue + Operation', () => {
  const action = buildQueuePauseAction({ queue: '600', operation: 'pause' });
  assert.match(action, /^Action: QueuePause\r\n/);
  assert.match(action, /Queue: 600/);
  assert.match(action, /Operation: pause/);
  assert.ok(action.endsWith('\r\n\r\n'), 'akcja kończy się podwójnym CRLF');
});

test('buildQueuePauseAction: unpause dodaje Operation: unpause', () => {
  const action = buildQueuePauseAction({ queue: '600', operation: 'unpause' });
  assert.match(action, /Operation: unpause/);
});

test('PauseQueueService: pauseQueue wysyła QueuePause i zwraca ok:true', async () => {
  const transport = new FakeTransport();
  const service = new PauseQueueService(transport);
  const result = await service.pauseQueue({ queue: '600', operation: 'pause' });
  assert.equal(result.ok, true);
  assert.equal(result.queue, '600');
  assert.equal(result.operation, 'pause');
  assert.match(transport.lastAction ?? '', /Action: QueuePause/);
  assert.match(transport.lastAction ?? '', /Queue: 600/);
});

test('PauseQueueService: awaria transportu gaszona — ok:false bez wyjątku (AGENTS.md)', async () => {
  const transport = new FakeTransport();
  transport.shouldThrow = true;
  const service = new PauseQueueService(transport);
  const result = await service.pauseQueue({ queue: '600', operation: 'pause' });
  assert.equal(result.ok, false);
});

test('RestServer trasuje POST /api/v1/queues/pause do PauseQueueController', async () => {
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
    new PauseQueueController(new PauseQueueService(transport)),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/queues/pause`, {
      method: 'POST',
      body: JSON.stringify({ queue: '600', operation: 'pause' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; queue: string; operation: string };
    assert.equal(body.ok, true);
    assert.equal(body.queue, '600');
    assert.equal(body.operation, 'pause');
    assert.match(transport.lastAction ?? '', /Action: QueuePause/);
  } finally {
    server.close();
  }
});

test('PauseQueueController: niepoprawny JSON -> 400 invalid_json', async () => {
  const controller = new PauseQueueController(new PauseQueueService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.pauseQueue(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/queues/pause`, {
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

test('PauseQueueController: nieznana operacja -> 400 validation_failed', async () => {
  const controller = new PauseQueueController(new PauseQueueService(new FakeTransport()));
  const { server, port } = await startServer((req, res) => void controller.pauseQueue(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/queues/pause`, {
      method: 'POST',
      body: JSON.stringify({ queue: '600', operation: 'mute' }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'validation_failed');
  } finally {
    server.close();
  }
});

test('Application: POST /api/v1/queues/pause trafia do fake AMI (e2e przez fake server)', async () => {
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
    const res = await fetch(`${base}/api/v1/queues/pause`, {
      method: 'POST',
      body: JSON.stringify({ queue: '600', operation: 'pause' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; queue: string; operation: string };
    assert.equal(body.ok, true);
    assert.equal(body.queue, '600');
    assert.equal(body.operation, 'pause');
    // Akcja trafia do fake AMI asynchronicznie (po nawiązaniu połączenia AMI), więc dajemy chwilę na dotarcie.
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.match(received, /Action: QueuePause/);
    assert.match(received, /Queue: 600/);
    assert.match(received, /Operation: pause/);
  } finally {
    await app.stop();
    fakeAmi.close();
  }
});