/**
 * SIP message builders/parsers (RFC 3261 + RFC 7616 Digest).
 *
 * Czyste funkcje — bez I/O, żeby dało się testować deterministycznie
 * (zgodnie z zasadą AGENTS.md: warstwy pisane tak, by awaria nie zależała od stanu zewnętrznego).
 */
import { createHash } from 'node:crypto';

/** Zdekodowane nagłówki WWW-Authenticate z odpowiedzi 401 (Digest). */
export interface SipDigestChallenge {
  realm: string;
  nonce: string;
  /** Additional opaque value, jeśli serwer go podał. */
  opaque?: string;
}

/** Buduje surową wiadomość REGISTER (RFC 3261 §22.2.2). */
export function buildRegisterRequest(opts: {
  uri: string;
  from: string;
  to: string;
  callId: string;
  cseq: number;
  authorization?: string;
}): string {
  const lines = [
    `REGISTER ${opts.uri} SIP/2.0`,
    `From: ${opts.from}`,
    `To: ${opts.to}`,
    `Call-ID: ${opts.callId}`,
    `CSeq: ${opts.cseq} REGISTER`,
    'Max-Forwards: 70',
  ];
  if (opts.authorization !== undefined) lines.push(`Authorization: ${opts.authorization}`);
  lines.push('Content-Length: 0');
  return lines.join('\r\n') + '\r\n\r\n';
}

/** Buduje nagłówek Authorization (Digest, RFC 7616) dla REGISTER/INVITE. */
export function buildDigestAuthorization(opts: {
  username: string;
  password: string;
  realm: string;
  nonce: string;
  uri: string;
  method: 'REGISTER' | 'INVITE';
  opaque?: string;
}): string {
  const response = computeDigestResponse(opts);
  const parts = [
    `Digest username="${opts.username}"`,
    `realm="${opts.realm}"`,
    `nonce="${opts.nonce}"`,
    `uri="${opts.uri}"`,
    `response=${response}`,
  ];
  if (opts.opaque !== undefined) parts.push(`opaque="${opts.opaque}"`);
  return parts.join(', ');
}

/** Wyodrębnia realm/nonce z nagłówka WWW-Authenticate (Digest), jeśli obecny. */
export function parseDigestChallenge(wWWAuthenticate: string | undefined | null): SipDigestChallenge | null {
  if (wWWAuthenticate === undefined || wWWAuthenticate === null) return null;
  if (!/^Digest\s/i.test(wWWAuthenticate)) return null;
  const realm = matchQuoted(wWWAuthenticate, 'realm');
  const nonce = matchQuoted(wWWAuthenticate, 'nonce');
  if (realm === null || nonce === null) return null;
  const opaque = matchQuoted(wWWAuthenticate, 'opaque');
  return opaque === null ? { realm, nonce } : { realm, nonce, opaque };
}

/** Parsuje status line odpowiedzi SIP; zwraca kod lub null, gdy to nie status line. */
export function parseSipStatusCode(message: string): number | null {
  const firstLine = message.split('\r\n', 1)[0] ?? '';
  const match = /^SIP\/2\.0\s+(\d{3})\b/.exec(firstLine);
  return match === null ? null : Number(match[1]);
}

/** Wyszukuje nagłówek (case-insensitive) zwracając wartość lub null. */
export function findHeader(message: string, name: string): string | null {
  const re = new RegExp(`^${escapeRegExp(name)}:\\s*(.*)$`, 'im');
  const match = re.exec(message);
  return match === null ? null : (match[1] ?? '').trim();
}

/**
 * Oblicza Digest response zgodnie z RFC 2617:
 * HA1 = MD5(username:realm:password), HA2 = MD5(method:uri),
 * response = MD5(HA1:nonce:HA2). Czysta funkcja (hash z node:crypto), więc
 * zgodna z tym, co zweryfikuje prawdziwy Asterisk (res_pjsip_authenticator_digest).
 */
export function computeDigestResponse(opts: {
  username: string;
  password: string;
  realm: string;
  nonce: string;
  uri: string;
  method: 'REGISTER' | 'INVITE';
}): string {
  const md5 = (value: string): string => createHash('md5').update(value).digest('hex');
  const ha1 = md5(`${opts.username}:${opts.realm}:${opts.password}`);
  const ha2 = md5(`${opts.method}:${opts.uri}`);
  return md5(`${ha1}:${opts.nonce}:${ha2}`);
}

function matchQuoted(input: string, field: string): string | null {
  const re = new RegExp(`${field}=("([^"]*)"|[^,\\s]+)`);
  const match = re.exec(input);
  if (match === null) return null;
  return (match[2] ?? '').trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}