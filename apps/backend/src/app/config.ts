import { z } from 'zod';

/**
 * Konfiguracja aplikacji z zmiennych środowiskowych (zod na granicy — AGENTS.md).
 * Wartości domyślne zgodne z docker-compose (AMIs via 5038, panel na 3000, REST na 3001).
 */
export const appConfigSchema = z.object({
  amiHost: z.string().min(1),
  amiPort: z.coerce.number().int().positive(),
  amiUsername: z.string().min(1),
  amiSecret: z.string().min(1),
  panelPort: z.coerce.number().int().positive(),
  restPort: z.coerce.number().int().positive(),
  /** Opcjonalny connectionString Postgresa; brak = pominięcie persystencji (rozmowy nie przerywamy). */
  databaseUrl: z.string().min(1).optional(),
  /** Opcjonalny adres Loki push API (Etap 5 — logi do Loki). Brak = logi pomijane, rozmowy działają dalej. */
  lokiUrl: z.string().min(1).optional(),
  /** Opcjonalny host Asterisk dla rejestracji softphone'ów (PJSIP); brak = 127.0.0.1. */
  sipHost: z.string().min(1).optional(),
  /** Opcjonalny port PJSIP; brak = 5060. */
  sipPort: z.coerce.number().int().positive().optional(),
});

export type AppConfig = z.infer<typeof appConfigSchema>;

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return appConfigSchema.parse({
    amiHost: env.AMI_HOST ?? '127.0.0.1',
    amiPort: env.AMI_PORT ?? 5038,
    amiUsername: env.AMI_USERNAME ?? 'backend',
    amiSecret: env.AMI_SECRET ?? 'changeme',
    panelPort: env.PANEL_PORT ?? 3000,
    restPort: env.REST_PORT ?? 3001,
    databaseUrl: env.DATABASE_URL,
    lokiUrl: env.LOKI_URL,
    sipHost: env.SIP_HOST,
    sipPort: env.SIP_PORT,
  });
}