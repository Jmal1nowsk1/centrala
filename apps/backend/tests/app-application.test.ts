import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Application } from '../src/app/application.js';

/**
 * Integration test kompozycji aplikacji (composition root).
 *
 * Weryfikuje, że Application startuje serwer HTTP, który:
 *  - serwuje panel agenta pod `/` (HTML z #call-events),
 *  - wystawia REST pod `/api/v1/*` (degradacja: brak bazy → puste results, nie 500),
 *  - serwuje bundle klienta socket.io pod `/socket.io/socket.io.js`,
 *  - zwraca 404 dla nieznanej ścieżki.
 *
 * Zgodnie z AGENTS.md: awaria frontendu/REST nie może rzucić wyjątku podczas startu,
 * bo telefony żyją w Asterisku. Dlatego start() resolve nawet gdy AMI jest nieosiągalne.
 */
test('Application: start serwuje panel + REST + bundle (graceful degradation)', async () => {
  const app = new Application({
    amiHost: '127.0.0.1',
    amiPort: 5038,
    amiUsername: 'backend',
    amiSecret: 'changeme',
    panelPort: 0,
    restPort: 0,
    // databaseUrl celowo brak → degradacja: panel bez historii, REST zwraca puste wyniki.
  });
  const server = await app.start();
  const addr = server.address();
  assert.ok(addr !== null && typeof addr === 'object');
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    const panel = await fetch(`${base}/`);
    assert.equal(panel.status, 200);
    const panelHtml = await panel.text();
    assert.match(panelHtml, /id="call-events"/, 'panel HTML zawiera #call-events');

    const events = await fetch(`${base}/api/v1/events`);
    assert.equal(events.status, 200);
    const eventsBody = (await events.json()) as { events: unknown[] };
    assert.ok(Array.isArray(eventsBody.events), 'REST events zwraca tablicę');

    const bundle = await fetch(`${base}/socket.io/socket.io.js`);
    assert.equal(bundle.status, 200);
    const bundleText = await bundle.text();
    assert.ok(bundleText.length > 0, 'bundle socket.io ma treść');

    const unknown = await fetch(`${base}/api/v1/nope`);
    assert.equal(unknown.status, 404);
  } finally {
    await app.stop();
  }
});

test('Application: GET /metrics zwraca eksposition w formacie tekstowym (Etap 5)', async () => {
  const app = new Application({
    amiHost: '127.0.0.1',
    amiPort: 5038,
    amiUsername: 'backend',
    amiSecret: 'changeme',
    panelPort: 0,
    restPort: 0,
  });
  const server = await app.start();
  const addr = server.address();
  assert.ok(addr !== null && typeof addr === 'object');
  const base = `http://127.0.0.1:${addr.port}`;
  try {
    const res = await fetch(`${base}/metrics`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /^text\/plain/);
    const body = await res.text();
    // Rejestr startuje pusty; format ekspozycji wymaga co najmniej końcówki z nowliną.
    assert.ok(body.endsWith('\n'));
  } finally {
    await app.stop();
  }
});

test('Application: GET /supervisor zwraca panel kierownika (degradacja bez bazy)', async () => {
  const app = new Application({
    amiHost: '127.0.0.1',
    amiPort: 5038,
    amiUsername: 'backend',
    amiSecret: 'changeme',
    panelPort: 0,
    restPort: 0,
    // Bez databaseUrl → degradacja: pusta tabela, ale 200 i poprawny HTML (AGENTS.md).
  });
  const server = await app.start();
  const addr = server.address();
  assert.ok(addr !== null && typeof addr === 'object');
  const base = `http://127.0.0.1:${addr.port}`;
  try {
    const res = await fetch(`${base}/supervisor`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="queue-stats"/, 'panel kierownika renderuje tabelę #queue-stats');
    assert.match(html, /id="supervisor-live"/);
  } finally {
    await app.stop();
  }
});

test('Application: stop() nie rzuca i zwalnia gniazda', async () => {
  const app = new Application({
    amiHost: '127.0.0.1',
    amiPort: 5038,
    amiUsername: 'backend',
    amiSecret: 'changeme',
    panelPort: 0,
    restPort: 0,
  });
  const server = await app.start();
  await app.stop();
  // Po stopie kolejne wywołanie nie może rzucić (idempotentne zwolnienie).
  await app.stop();
  assert.ok(server.listening === false || server.listening === undefined);
});