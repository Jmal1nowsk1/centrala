import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrames, normalizeHeaderKey, eventName } from '../src/ami/parser.js';

test('parseFrames: jedna wiadomość z blokiem nagłówków', () => {
  const raw = 'Event: DIAL_START\r\nChannel: SIP/101-00000001\r\n\r\n';
  const { frames, rest } = parseFrames(raw);
  assert.equal(frames.length, 1);
  assert.equal(frames[0]!.message.headers['Event'], 'DIAL_START');
  assert.equal(frames[0]!.message.headers['Channel'], 'SIP/101-00000001');
  assert.equal(rest, '');
});

test('parseFrames: wiele wiadomości w jednym buforze', () => {
  const raw =
    'Event: A\r\nFoo: 1\r\n\r\nEvent: B\r\nFoo: 2\r\n\r\n';
  const { frames, rest } = parseFrames(raw);
  assert.equal(frames.length, 2);
  assert.equal(frames[0]!.message.headers['Event'], 'A');
  assert.equal(frames[1]!.message.headers['Event'], 'B');
  assert.equal(rest, '');
});

test('parseFrames: niedokończona wiadomość zostaje w rest (bufor dla TCP)', () => {
  const { frames, rest } = parseFrames('Event: X\r\nChan: SIP/1');
  assert.equal(frames.length, 0);
  assert.equal(rest, 'Event: X\r\nChan: SIP/1');
});

test('parseFrames: garbage bez ":" jest pomijany', () => {
  const { frames } = parseFrames('junkline\r\nEvent: Y\r\n\r\n');
  assert.equal(frames.length, 1);
  assert.equal(frames[0]!.message.headers['Event'], 'Y');
  assert.ok(!('junkline' in frames[0]!.message.headers));
});

test('normalizeHeaderKey: kanoniczna forma', () => {
  assert.equal(normalizeHeaderKey('channel'), 'Channel');
  assert.equal(normalizeHeaderKey('uniqueid'), 'Uniqueid');
  assert.equal(normalizeHeaderKey('Caller-Name'), 'CallerName');
});

test('eventName: zwraca nazwę lub null', () => {
  assert.equal(eventName({ headers: { Event: 'CORE_SHOW_NAME' }, body: '' }), 'CORE_SHOW_NAME');
  assert.equal(eventName({ headers: { Foo: 'bar' }, body: '' }), null);
});