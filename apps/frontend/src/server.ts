import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { renderAgentPanel } from './page.js';
import type { CallStateEvent } from './types.js';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * Serwer HTTP panelu agenta = tylko transport (AGENTS.md).
 * Render HTML przez renderAgentPanel; bundle socket.io serwujemy jako statykę.
 */
export class FrontendServer {
  constructor(private readonly events: () => Promise<CallStateEvent[]>) {}

  async start(port: number, host = '127.0.0.1'): Promise<http.Server> {
    const server = http.createServer((req, res) => {
      void this.route(req, res);
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => resolve());
    });
    return server;
  }

  private async route(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/' && req.method === 'GET') {
      const events = await this.events();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderAgentPanel(events));
      return;
    }
    if (url.pathname === '/socket.io/socket.io.js' && req.method === 'GET') {
      try {
        const bundle = await readFile(path.join(here, '..', 'public', 'socket.io.js'), 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(bundle);
        return;
      } catch {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'not_found' }));
        return;
      }
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  }
}