import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildRegisterRequest, computeDigestResponse, parseDigestChallenge, parseSipStatusCode, findHeader } from '../src/sip/sip-message.js';

test('buildRegisterRequest: nagłówek REGISTER + wymagane nagłówki', () => {
  const msg = buildRegisterRequest({
    uri: 'sip:101@10.0.0.5:5060',
    from: '<sip:101@10.0.0.5:5060>',
    to: '<sip:101@10.0.0.5:5060>',
    callId: 'abc123',
    cseq: 1,
  });
  assert.ok(msg.startsWith('REGISTER sip:101@10.0.0.5:5060 SIP/2.0\r\n'), 'pierwsza linia = REGISTER');
  assert.match(msg, /^From: <sip:101@10\.0\.0\.5:5060>/m);
  assert.match(msg, /^To: <sip:101@10\.0\.0\.5:5060>/m);
  assert.match(msg, /^Call-ID: abc123\r\n/m);
  assert.match(msg, /^CSeq: 1 REGISTER\r\n/m);
  assert.match(msg, /\r\n\r\n$/);
});

test('parseSipStatusCode: 200/401/486 i brak status line', () => {
  assert.equal(parseSipStatusCode('SIP/2.0 200 OK\r\nVia: x'), 200);
  assert.equal(parseSipStatusCode('SIP/2.0 401 Unauthorized\r\n'), 401);
  assert.equal(parseSipStatusCode('SIP/2.0 486 Here call is being answered'), 486);
  assert.equal(parseSipStatusCode('NOT-A-STATUS 200 OK'), null);
  assert.equal(parseSipStatusCode(''), null);
});

test('findHeader: case-insensitive, zwraca wartość lub null', () => {
  const msg = 'SIP/2.0 401 Unauthorized\r\nWWW-Authenticate: Digest realm="asterisk", nonce="abc"\r\n';
  assert.equal(findHeader(msg, 'www-authenticate'), 'Digest realm="asterisk", nonce="abc"');
  assert.equal(findHeader(msg, 'X-Unknown'), null);
});

test('parseDigestChallenge: realm/nonce/opaque; null dla nie-Digest', () => {
  const ch = parseDigestChallenge('Digest realm="asterisk", nonce="abc123", opaque="op"');
  assert.equal(ch?.realm, 'asterisk');
  assert.equal(ch?.nonce, 'abc123');
  assert.equal(ch?.opaque, 'op');
  assert.equal(parseDigestChallenge('Bearer realm="x"'), null);
  assert.equal(parseDigestChallenge(null), null);
});

test('computeDigestResponse: RFC 2617 — deterministyczny, wrażliwy na hasło', () => {
  const base = { username: 'alice', password: 'secret', realm: 'asterisk', nonce: 'n1', uri: 'sip:101@host', method: 'REGISTER' as const };
  const a = computeDigestResponse(base);
  const b = computeDigestResponse(base);
  assert.equal(a, b, 'determinizm');
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.notEqual(computeDigestResponse({ ...base, password: 'other' }), a, 'zmiana hasła zmienia odpowiedź');
  assert.notEqual(computeDigestResponse({ ...base, method: 'INVITE' }), a, 'zmiana metody zmienia odpowiedź');
});

test('computeDigestResponse: zgodny z ręcznym łańcuchem MD5 (RFC 2617)', () => {
  // Niezależna rekonstrukcja: HA1=MD5(user:realm:pass), HA2=MD5(method:uri), resp=MD5(HA1:nonce:HA2).
  const md5 = (s: string): string => createHash('md5').update(s).digest('hex');
  const expected = md5(`${md5('u:r:p')}:nonce1:${md5('REGISTER:sip:x')}`);
  assert.equal(computeDigestResponse({ username: 'u', password: 'p', realm: 'r', nonce: 'nonce1', uri: 'sip:x', method: 'REGISTER' }), expected);
});