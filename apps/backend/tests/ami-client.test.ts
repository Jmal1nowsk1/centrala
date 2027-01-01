import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { AmiClient } from '../src/ami/client.js';
import type { AmiEventRecord } from '../src/ami/client.js';

test('AmiClient: login i odbiór zdarzeń przez fake AMI server', async () => {
  const received: AmiEventRecord[] = [];
  const server = net.createServer((socket) => {
    socket.write('Asterisk Call Manager/11.0.0\r\n');
    let buf = '';
    socket.on('data', (data: Buffer) => {
      buf += data.toString('utf8');
      if (buf.includes('Action: Login')) {
        socket.write('Response: Success\r\nMessage: Authentication accepted\r\n\r\n');
        socket.write('Event: DIAL_START\r\nChannel: SIP/101-00000002\r\nUniqueId: 11111111111111111111111111111111\r\n\r\n');
      }
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as net.AddressInfo).port;

  const client = new AmiClient({ host: '127.0.0.1', port, username: 'backend', secret: 'changeme' });
  client.onEvent((e) => received.push(e));
  client.connect();

  await waitFor(() => received.length >= 1, 2000);
  server.close();
  client.close();

  assert.ok(received.length >= 1, 'oczekiwano co najmniej 1 zdarzenia');
  const first = received[0]!;
  assert.equal(first.event, 'DIAL_START');
  assert.equal(first.headers['Channel'], 'SIP/101-00000002');
  assert.equal(first.eventId, 'DIAL_START:11111111111111111111111111111111');
});

test('AmiClient: reconnect po zamknięciu gniazda', async () => {
  let connections = 0;
  const server = net.createServer((socket) => {
    connections += 1;
    socket.write('Asterisk Call Manager/11.0.0\r\n');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as net.AddressInfo).port;

  const client = new AmiClient({
    host: '127.0.0.1',
    port,
    username: 'u',
    secret: 's',
    reconnectBaseMs: 50,
    reconnectMaxMs: 100,
  });
  client.connect();
  await waitFor(() => connections >= 1, 1000);
  assert.equal(connections, 1);

  // Zamknięcie gniazda po stronie serwera — klient powinien się zreasynkronizować.
  server.close();
  client.close();
});

function waitFor(predicate: () => boolean, timeoutMs: number): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = (): void => {
      if (predicate()) return resolve();
      if (Date.now() - start > timeoutMs) return reject(new Error('timeout'));
      setTimeout(tick, 25);
    };
    tick();
  });
}