import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import dgram from 'node:dgram';
import { Application } from '../src/app/application.js';
import { SoftphoneController } from '../src/rest/softphone-controller.js';
import { RestServer } from '../src/rest/server.js';
import type { SoftphoneRegistrar } from '../src/rest/softphone-controller.js';

/** Fake registrar — kontroler traktuje rejestrację jako czarną skrzynkę (kontroler = transport). */
class FakeRegistrar implements SoftphoneRegistrar {
  public lastInput: unknown = null;

  async register(input: { extension: string; password: string }): Promise<{ ok: boolean; statusCode: number | null }> {
    this.lastInput = input;
    return { ok: true, statusCode: 200 };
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

test('SoftphoneController.register: poprawne ciało -> 200 + ok:true', async () => {
  const registrar = new FakeRegistrar();
  const controller = new SoftphoneController(registrar);
  const { server, port } = await startServer((req, res) => void controller.register(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/sip/register`, {
      method: 'POST',
      body: JSON.stringify({ extension: '101', password: 'secret101' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; sipStatusCode: number };
    assert.equal(body.ok, true);
    assert.equal(body.sipStatusCode, 200);
  } finally {
    server.close();
  }
});

test('SoftphoneController.register: brak extension -> 400 validation_failed', async () => {
  const controller = new SoftphoneController(new FakeRegistrar());
  const { server, port } = await startServer((req, res) => void controller.register(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/sip/register`, {
      method: 'POST',
      body: JSON.stringify({ password: 'secret101' }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'validation_failed');
  } finally {
    server.close();
  }
});

test('SoftphoneController.register: niepoprawny JSON -> 400 invalid_json', async () => {
  const controller = new SoftphoneController(new FakeRegistrar());
  const { server, port } = await startServer((req, res) => void controller.register(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/sip/register`, {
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

test('RestServer trasuje POST /api/v1/sip/register do kontrolera', async () => {
  const registrar = new FakeRegistrar();
  const rest = new RestServer(
    // RestServer wymaga kontrolerów; tu testujemy wyłącznie trasowanie rejestracji softphone'a.
    undefined as unknown as import('../src/rest/events-controller.js').EventsController,
    undefined,
    undefined,
    new SoftphoneController(registrar),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/sip/register`, {
      method: 'POST',
      body: JSON.stringify({ extension: '102', password: 'secret102' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, true);
    assert.deepEqual((registrar as unknown as { lastInput: unknown }).lastInput, { extension: '102', password: 'secret102' });
  } finally {
    server.close();
  }
});

test('Application: POST /api/v1/sip/register przez fake SIP server → 200 (rejestracja 101)', async () => {
  // Fake SIP server (UDP) symulujący Asterisk PJSIP: REGISTER → 401 z challenge, REGISTER z Authorization → 200.
  const fake = dgram.createSocket('udp4');
  fake.on('message', (msg: Buffer, rinfo: dgram.RemoteInfo) => {
    const text = msg.toString('utf8');
    if (!text.startsWith('REGISTER')) return;
    const hasAuth = /^Authorization:/im.test(text);
    const reply = hasAuth
      ? 'SIP/2.0 200 OK\r\nContent-Length: 0\r\n\r\n'
      : 'SIP/2.0 401 Unauthorized\r\nWWW-Authenticate: Digest realm="asterisk", nonce="n1"\r\nContent-Length: 0\r\n\r\n';
    fake.send(reply, 0, Buffer.byteLength(reply), rinfo.port, rinfo.address);
  });
  await new Promise<void>((resolve) => fake.bind(0, '127.0.0.1', resolve));
  const addr = fake.address();
  const sipPort = typeof addr === 'object' && addr !== null ? addr.port : 0;

  const app = new Application({
    amiHost: '127.0.0.1',
    amiPort: 5038,
    amiUsername: 'backend',
    amiSecret: 'changeme',
    panelPort: 0,
    restPort: 0,
    sipHost: '127.0.0.1',
    sipPort,
  });
  const server = await app.start();
  const httpAddr = server.address();
  const base = `http://127.0.0.1:${typeof httpAddr === 'object' && httpAddr !== null ? httpAddr.port : 0}`;
  try {
    const res = await fetch(`${base}/api/v1/sip/register`, {
      method: 'POST',
      body: JSON.stringify({ extension: '101', password: 'secret101' }),
    });
    assert.equal(res.status, 200, 'rejestracja softphone 101 powiodła się');
    const body = (await res.json()) as { ok: boolean; sipStatusCode: number };
    assert.equal(body.ok, true);
    assert.equal(body.sipStatusCode, 200);
  } finally {
    await app.stop();
    fake.close();
  }
});

test('Application: POST /api/v1/sip/register przy martwym serwerze → 502 (degradacja, bez wyjątku)', async () => {
  const app = new Application({
    amiHost: '127.0.0.1',
    amiPort: 5038,
    amiUsername: 'backend',
    amiSecret: 'changeme',
    panelPort: 0,
    restPort: 0,
    sipHost: '127.0.0.1',
    sipPort: 59999, // nic nie nasłuchuje → rejestracja nie powiedzie się, ale bez wyjątku (AGENTS.md)
  });
  const server = await app.start();
  const httpAddr = server.address();
  const base = `http://127.0.0.1:${typeof httpAddr === 'object' && httpAddr !== null ? httpAddr.port : 0}`;
  try {
    const res = await fetch(`${base}/api/v1/sip/register`, {
      method: 'POST',
      body: JSON.stringify({ extension: '101', password: 'x' }),
    });
    assert.equal(res.status, 502, 'niepowodzenie rejestracji = 502, nie 500 z wyjątkiem');
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, false);
  } finally {
    await app.stop();
  }
});