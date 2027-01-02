import { Pool } from 'pg';
import { Queue } from 'bullmq';
import { loadJobWorkerConfig } from './config.js';
import { QueueEventPipeline } from './pipeline.js';
import { CrmWebhookDispatcher, FetchHttpPoster } from './crm-webhook-dispatcher.js';
import { BullQueueAdapter } from './queue-adapter.js';

/**
 * Punkt wejścia procesu job-worker (Etap 4).
 *
 * Osobny proces (nigdy w kontekście rozmów): czyta nowe `asterisk_events` z PG,
 * klasyfikuje DialEnd i wykonuje best-effort wysyłkę webhooków CRM + enqueue do BullMQ.
 * Awaria dowolnego kroku jest gaszona — telefony w Asterisku nie są od tego zależne.
 */
async function main(): Promise<void> {
  const config = loadJobWorkerConfig();

  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl === undefined) {
    console.error('[job-worker] DATABASE_URL nie ustawione — brak źródła zdarzeń, kończę.');
    process.exitCode = 1;
    return;
  }

  const pgPool = new Pool({ connectionString: databaseUrl });
  const queue =
    config.redisUrl === undefined
      ? null
      : new Queue('queue-events', {
          connection: { url: config.redisUrl },
          // Bez worker.run w tym procesie: worker konsumuje kolejki osobno (osobny deploy).
        });

  const pipeline = new QueueEventPipeline(
    pgPool,
    new CrmWebhookDispatcher(new FetchHttpPoster(), config.crmWebhookBaseUrl),
    new BullQueueAdapter(queue),
  );

  const timer = setInterval(() => {
    void pipeline.pollOnce();
  }, config.pollIntervalMs);

  const shutdown = () => {
    clearInterval(timer);
    void queue?.close();
    void pgPool.end();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  console.log(
    `[job-worker] start: poll co ${config.pollIntervalMs} ms, webhook=${config.crmWebhookBaseUrl ?? '<brak>'}, ` +
      `redis=${config.redisUrl === undefined ? '<brak>' : '<tak>'}`,
  );
}

void main();