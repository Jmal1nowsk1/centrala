import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { Application } from '../src/app/application.js';
import { OutboundCampaignService } from '../src/campaigns/campaign-service.js';
import { OutboundOriginateService } from '../src/calls/originate-service.js';
import { CampaignsController } from '../src/rest/campaigns-controller.js';
import { RestServer } from '../src/rest/server.js';
import type { OriginateDispatcher, OriginateResult } from '../src/calls/originate-service.js';
import type { OriginateInput } from '../src/calls/originate-message.js';

/** Fake dispatcher originate: zapisuje pary (channel, extension) i konfigurowalna awaria per cel. */
class FakeOriginateDispatcher implements OriginateDispatcher {
  public readonly dispatched: OriginateInput[] = [];
  public failExtensions = new Set<string>();

  async originate(input: OriginateInput): Promise<OriginateResult> {
    this.dispatched.push(input);
    if (this.failExtensions.has(input.extension)) return { ok: false };
    return { ok: true };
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

test('OutboundCampaignService: dialuje każdy cel i zwraca agregat (2 ok, 0 failed)', async () => {
  const dispatcher = new FakeOriginateDispatcher();
  const service = new OutboundCampaignService(dispatcher);
  const result = await service.dialCampaign([
    { channel: 'PJSIP/101', extension: '101' },
    { channel: 'PJSIP/102', extension: '102' },
  ]);
  assert.equal(result.total, 2);
  assert.equal(result.ok, 2);
  assert.equal(result.failed, 0);
  assert.equal(dispatcher.dispatched.length, 2);
  assert.equal(dispatcher.dispatched[0]?.channel, 'PJSIP/101');
  assert.equal(dispatcher.dispatched[1]?.extension, '102');
});

test('OutboundCampaignService: błąd jednego celu nie przerywa pozostałych (AGENTS.md)', async () => {
  const dispatcher = new FakeOriginateDispatcher();
  dispatcher.failExtensions.add('101');
  const service = new OutboundCampaignService(dispatcher);
  const result = await service.dialCampaign([
    { channel: 'PJSIP/101', extension: '101' },
    { channel: 'PJSIP/102', extension: '102' },
  ]);
  assert.equal(result.ok, 1);
  assert.equal(result.failed, 1);
  assert.equal(dispatcher.dispatched.length, 2, 'obacele nadal były dialowane');
});

test('OutboundCampaignService: wyjątek z dyspatchera gaszony (brak propagacji)', async () => {
  const throwingDispatcher: OriginateDispatcher = {
    originate: async (_input: OriginateInput): Promise<OriginateResult> => {
      throw new Error('AMI down');
    },
  };
  const service = new OutboundCampaignService(throwingDispatcher);
  const result = await service.dialCampaign([{ channel: 'PJSIP/101', extension: '101' }]);
  assert.equal(result.failed, 1);
  assert.equal(result.ok, 0);
});

test('RestServer trasuje POST /api/v1/campaigns/dial do CampaignsController', async () => {
  const dispatcher = new FakeOriginateDispatcher();
  const rest = new RestServer(
    undefined as unknown as import('../src/rest/events-controller.js').EventsController,
    undefined,
    undefined,
    undefined,
    undefined,
    new CampaignsController(new OutboundCampaignService(dispatcher)),
  );
  const { server, port } = await startServer((req, res) => void rest.handle(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/campaigns/dial`, {
      method: 'POST',
      body: JSON.stringify({
        targets: [
          { channel: 'PJSIP/101', extension: '101' },
          { channel: 'PJSIP/102', extension: '102' },
        ],
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { total: number; ok: number; failed: number };
    assert.equal(body.total, 2);
    assert.equal(body.ok, 2);
    assert.equal(dispatcher.dispatched.length, 2);
  } finally {
    server.close();
  }
});

test('CampaignsController: niepoprawny JSON -> 400 invalid_json', async () => {
  const controller = new CampaignsController(new OutboundCampaignService(new FakeOriginateDispatcher()));
  const { server, port } = await startServer((req, res) => void controller.dialCampaign(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/campaigns/dial`, {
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

test('CampaignsController: brak targets -> 400 validation_failed', async () => {
  const controller = new CampaignsController(new OutboundCampaignService(new FakeOriginateDispatcher()));
  const { server, port } = await startServer((req, res) => void controller.dialCampaign(req, res));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/campaigns/dial`, {
      method: 'POST',
      body: JSON.stringify({ targets: [] }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, 'validation_failed');
  } finally {
    server.close();
  }
});

test('Application: POST /api/v1/campaigns/dial trafia do fake AMI (e2e przez fake server)', async () => {
  // Fake AMI (TCP): akceptuje połączenie i zapisuje odebrane akcje.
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
    const res = await fetch(`${base}/api/v1/campaigns/dial`, {
      method: 'POST',
      body: JSON.stringify({
        targets: [
          { channel: 'PJSIP/101', extension: '101', timeoutSeconds: 30 },
          { channel: 'PJSIP/102', extension: '102' },
        ],
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { total: number; ok: number; failed: number };
    assert.equal(body.total, 2);
    assert.equal(body.ok, 2);
    // Akcje trafiają do fake AMI asynchronicznie — dajemy chwilę na dotarcie.
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.match(received, /Action: Originate[\s\S]*Channel: PJSIP\/101[\s\S]*Extn: 101/);
    assert.match(received, /Action: Originate[\s\S]*Channel: PJSIP\/102[\s\S]*Extn: 102/);
  } finally {
    await app.stop();
    fakeAmi.close();
  }
});