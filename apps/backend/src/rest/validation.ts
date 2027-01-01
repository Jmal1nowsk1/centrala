import { z } from 'zod';

/**
 * Schematy walidacji REST API (Etap 2).
 *
 * ZASADA: walidacja na granicy HTTP — kontroler tylko transportuje,
 * logika w serwisie (AGENTS.md).
 */

export const listEventsQuerySchema = z.object({
  event: z.string().min(1).optional(),
  channel: z.string().min(1).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
});

export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;

export const listQueuesQuerySchema = z.object({
  name: z.string().min(1).optional(),
  strategy: z.enum(['ringall', 'ringallv2', 'leastrecent', 'fewestcalls', 'random', 'rrmemory', 'linear', 'rt', 'rrmedic', 'wakeup', 'roundrobin', 'custom', 'leastuptime', 'rdroid']).optional(),
});

export type ListQueuesQuery = z.infer<typeof listQueuesQuerySchema>;

export const eventDtoSchema = z.object({
  id: z.number().int().positive(),
  event: z.string(),
  uniqueId: z.string().nullable(),
  channel: z.string().nullable(),
  occurredAt: z.string().datetime(),
});

export type EventDto = z.infer<typeof eventDtoSchema>;