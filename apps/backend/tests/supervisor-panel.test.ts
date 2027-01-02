import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderSupervisorPanel, renderSupervisorRow } from '../src/app/supervisor-panel.js';

/**
 * Testy jednostkowe panelu kierownika (Etap 5).
 * Render jest czysty (bez I/O), więc testujemy HTML i escapowanie.
 */

test('renderSupervisorRow: wiersz zawiera nazwę kolejki i liczniki', () => {
  const row = renderSupervisorRow({ queueName: 'callcenter-queue', answered: 2, abandoned: 1, other: 0 });
  assert.match(row, /callcenter-queue/);
  assert.match(row, /<td>2<\/td>/);
  assert.match(row, /<td>1<\/td>/);
  assert.match(row, /<td>3<\/td>/); // total = answered + abandoned + other
});

test('renderSupervisorRow: escapowanie HTML (XSS)', () => {
  const row = renderSupervisorRow({ queueName: '<script>alert(1)</script>', answered: 0, abandoned: 0, other: 0 });
  assert.ok(!row.includes('<script>alert'), ' Nazwa kolejki jest escapowana');
  assert.match(row, /&lt;script&gt;/);
});

test('renderSupervisorPanel: tabela #queue-stats + nagłówki kolumn', () => {
  const html = renderSupervisorPanel([
    { queueName: 'callcenter-queue', answered: 1, abandoned: 0, other: 1 },
    { queueName: 'vip', answered: 0, abandoned: 2, other: 0 },
  ]);
  assert.match(html, /id="queue-stats"/);
  assert.match(html, /id="queue-stats-body"/);
  assert.match(html, /Odebrane/);
  assert.match(html, /Porzucone/);
  assert.match(html, /Inne/);
  assert.equal(html.match(/<tr>/g)?.length, 3, 'nagłówek + 2 wierszy danych');
});

test('renderSupervisorPanel: pusta lista → tylko wiersz nagłówka', () => {
  const html = renderSupervisorPanel([]);
  assert.match(html, /id="queue-stats"/);
  assert.equal(html.match(/<tr>/g)?.length, 1, 'tylko nagłówek, brak wierszy danych');
});