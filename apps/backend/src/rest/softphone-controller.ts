import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

export const registerSoftphoneBodySchema = z.object({
  extension: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
});

export type RegisterSoftphoneBody = z.infer<typeof registerSoftphoneBodySchema>;

/** Minimalny kontrakt serwisu rejestracji — kontroler zależy od kontraktu, nie od implementacji. */
export interface SoftphoneRegistrar {
  register(input: RegisterSoftphoneBody): Promise<{ ok: boolean; statusCode: number | null }>;
}

/**
 * Kontroler rejestracji softphone'a = tylko transport HTTP (AGENTS.md).
 * Rejestracja jest best-effort: błąd nie przerywa rozmów, więc zwracamy kod/status bez rzucania.
 */
export class SoftphoneController {
  constructor(private readonly registrar: SoftphoneRegistrar) {}

  async register(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks).toString('utf8');

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(raw);
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'invalid_json' }));
      return;
    }

    const parsed = registerSoftphoneBodySchema.safeParse(parsedBody);
    if (!parsed.success) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'validation_failed', issues: parsed.error.issues }));
      return;
    }

    const result = await this.registrar.register(parsed.data);
    res.writeHead(result.ok ? 200 : 502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: result.ok, sipStatusCode: result.statusCode }));
  }
}