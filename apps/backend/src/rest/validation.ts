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

export const activeCallsQuerySchema = z.object({
  channel: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
});

export type ActiveCallsQuery = z.infer<typeof activeCallsQuerySchema>;

export const activeCallDtoSchema = z.object({
  uniqueId: z.string().nullable(),
  channel: z.string().nullable(),
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime().nullable(),
});

export type ActiveCallDto = z.infer<typeof activeCallDtoSchema>;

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

export const reportsQuerySchema = z.object({
  queue: z.string().min(1).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  outcome: z.enum(['answered', 'abandoned', 'other']).optional(),
});

export type ReportsQuery = z.infer<typeof reportsQuerySchema>;

export const queueReportRowSchema = z.object({
  queueId: z.number().int().positive(),
  queueName: z.string(),
  answered: z.number().int().min(0),
  abandoned: z.number().int().min(0),
  other: z.number().int().min(0),
  total: z.number().int().min(0),
});

export type QueueReportRow = z.infer<typeof queueReportRowSchema>;

export const queueMembersQuerySchema = z.object({
  queue: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

export type QueueMembersQuery = z.infer<typeof queueMembersQuerySchema>;

export const memberStatusQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  endpoint: z.string().min(1).max(128).optional(),
  paused: z.enum(['true', 'false']).optional(),
});

export type MemberStatusQuery = z.infer<typeof memberStatusQuerySchema>;

export const memberSummaryQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
});

export type MemberSummaryQuery = z.infer<typeof memberSummaryQuerySchema>;

export const availableMembersQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
});

export type AvailableMembersQuery = z.infer<typeof availableMembersQuerySchema>;

export const unavailableMembersQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
});

export type UnavailableMembersQuery = z.infer<typeof unavailableMembersQuerySchema>;

export const abandonedCallsQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type AbandonedCallsQuery = z.infer<typeof abandonedCallsQuerySchema>;

export const answeredCallsQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type AnsweredCallsQuery = z.infer<typeof answeredCallsQuerySchema>;

export const otherCallsQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type OtherCallsQuery = z.infer<typeof otherCallsQuerySchema>;

export const callsQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type CallsQuery = z.infer<typeof callsQuerySchema>;

export const reportSummaryQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type ReportSummaryQuery = z.infer<typeof reportSummaryQuerySchema>;

export const dailyReportQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type DailyReportQuery = z.infer<typeof dailyReportQuerySchema>;

export const hourlyReportQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type HourlyReportQuery = z.infer<typeof hourlyReportQuerySchema>;

export const monthlyReportQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type MonthlyReportQuery = z.infer<typeof monthlyReportQuerySchema>;

export const weeklyReportQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type WeeklyReportQuery = z.infer<typeof weeklyReportQuerySchema>;

export const quarterlyReportQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type QuarterlyReportQuery = z.infer<typeof quarterlyReportQuerySchema>;

export const yearlyReportQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type YearlyReportQuery = z.infer<typeof yearlyReportQuerySchema>;

export const dayOfWeekReportQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type DayOfWeekReportQuery = z.infer<typeof dayOfWeekReportQuerySchema>;

export const businessHoursReportQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type BusinessHoursReportQuery = z.infer<typeof businessHoursReportQuerySchema>;

export const queueRankingQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type QueueRankingQuery = z.infer<typeof queueRankingQuerySchema>;

export const answerRateQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type AnswerRateQuery = z.infer<typeof answerRateQuerySchema>;

export const abandonRateQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type AbandonRateQuery = z.infer<typeof abandonRateQuerySchema>;

export const answerRateAlertsQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  threshold: z.coerce.number().min(0).max(1).optional(),
});

export type AnswerRateAlertsQuery = z.infer<typeof answerRateAlertsQuerySchema>;

export const abandonRateAlertsQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  threshold: z.coerce.number().min(0).max(1).optional(),
});

export type AbandonRateAlertsQuery = z.infer<typeof abandonRateAlertsQuerySchema>;

export const abandonRateTrendQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type AbandonRateTrendQuery = z.infer<typeof abandonRateTrendQuerySchema>;

export const answerRateTrendQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type AnswerRateTrendQuery = z.infer<typeof answerRateTrendQuerySchema>;

export const monthlyAnswerRateQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type MonthlyAnswerRateQuery = z.infer<typeof monthlyAnswerRateQuerySchema>;

export const monthlyAbandonRateQuerySchema = z.object({
  queue: z.string().min(1).max(128).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type MonthlyAbandonRateQuery = z.infer<typeof monthlyAbandonRateQuerySchema>;