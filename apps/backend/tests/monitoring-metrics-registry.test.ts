import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MetricsRegistry } from '../src/monitoring/metrics-registry.js';

/**
 * Testy rejestru metryk (Etap 5 — monitoring).
 *
 * Metryka jest czysta (brak I/O), więc testy wyłącznie na czystych wartościach:
 * rejestracja, accumulative counters, deterministyczny format ekspozycji.
 */

test('MetricsRegistry: renderuje HELP/TYPE i serie z etykietami', () => {
  const reg = new MetricsRegistry();
  reg.register({ name: 'asterisk_events_received_total', help: 'Zdarzenia AMI', type: 'counter' });
  reg.increment('asterisk_events_received_total', { event: 'DialEnd' });
  reg.increment('asterisk_events_received_total', { event: 'DialEnd' });
  reg.increment('asterisk_events_received_total', { event: 'DialStart' });

  const out = reg.render();
  assert.match(out, /^# HELP asterisk_events_received_total /);
  assert.match(out, /^# TYPE asterisk_events_received_total counter$/m);
  assert.match(out, /asterisk_events_received_total\{event="DialEnd"\} 2/);
  assert.match(out, /asterisk_events_received_total\{event="DialStart"\} 1/);
});

test('MetricsRegistry: etykiety są sortowane (determinizm renderu)', () => {
  const reg = new MetricsRegistry();
  reg.register({ name: 'metric_total', help: 'h', type: 'counter' });
  reg.increment('metric_total', { b: '2', a: '1' });
  const out = reg.render();
  assert.match(out, /metric_total\{a="1",b="2"\} 1/);
});

test('MetricsRegistry: brak etykiet => seria bez nawiasów', () => {
  const reg = new MetricsRegistry();
  reg.register({ name: 'plain_counter', help: 'h', type: 'counter' });
  reg.increment('plain_counter');
  assert.match(reg.render(), /^plain_counter 1$/m);
});

test('MetricsRegistry: nieznana metryka = no-op (degradacja, nie wyjątek)', () => {
  const reg = new MetricsRegistry();
  reg.register({ name: 'known', help: 'h', type: 'counter' });
  reg.increment('unknown_metric'); // nie rzuca
  assert.equal(reg.render().includes('unknown_metric'), false);
});

test('MetricsRegistry: get() zwraca 0 dla braku serii, inkrementuje tylko zarejestrowane', () => {
  const reg = new MetricsRegistry();
  reg.register({ name: 'c', help: 'h', type: 'counter' });
  assert.equal(reg.get('c'), 0);
  reg.increment('c');
  assert.equal(reg.get('c'), 1);
});

test('MetricsRegistry: render bez zarejestrowanych metryk to pusty tekst + nowlinia', () => {
  const reg = new MetricsRegistry();
  assert.equal(reg.render(), '\n');
});