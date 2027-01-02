import { z } from 'zod';

/**
 * Konfiguracja procesu job-worker (Etap 4).
 *
 * Zgodnie z AGENTS.md: awaria webhooków CRM / Redis NIGDY nie przerywa rozmów w Asterisku.
 * Worker czyta zdarzenia z tabeli `asterisk_events` (źródło prawdy zapisane przez klienta AMI)
 * i traktuje wysyłkę webhooków jako "best effort" — błędy są gaszone, nie propagowane do telefonii.
 */
export const jobWorkerConfigSchema = z.object({
  /** Adres Redis dla BullMQ (opcjonalny — brak = pominięcie kolejki, tylko odczyt z PG). */
  redisUrl: z.string().min(1).optional(),
  /** Bazowy URL webhooków CRM (opcjonalny — brak = degradacja: brak wysyłki). */
  crmWebhookBaseUrl: z.string().min(1).optional(),
  /** Interwał pollingu nowych zdarzeń z `asterisk_events` w ms. */
  pollIntervalMs: z.coerce.number().int().positive(),
  /** Maksymalna liczba zdarzeń na jedno odczytanie (ogranicznik wsadu do kolejki). */
  pollBatchSize: z.coerce.number().int().positive(),
});

export type JobWorkerConfig = z.infer<typeof jobWorkerConfigSchema>;

export function loadJobWorkerConfig(env: NodeJS.ProcessEnv = process.env): JobWorkerConfig {
  return jobWorkerConfigSchema.parse({
    redisUrl: env.REDIS_URL,
    crmWebhookBaseUrl: env.CRM_WEBHOOK_BASE_URL,
    pollIntervalMs: env.JOB_WORKER_POLL_INTERVAL_MS ?? 5000,
    pollBatchSize: env.JOB_WORKER_POLL_BATCH ?? 50,
  });
}