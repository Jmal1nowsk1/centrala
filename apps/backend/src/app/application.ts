import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

import { AmiClient } from '../ami/client.js';
import type { AmiEventRecord } from '../ami/client.js';
import { AmiEventStore } from '../ami/event-store.js';
import { RealtimeService } from '../realtime/realtime-service.js';
import { SocketIoGateway } from '../realtime/socket-io-gateway.js';
import { QueueReportWriter } from '../reports/queue-report-writer.js';
import { deriveQueueReport } from '../reports/queue-report-deriver.js';
import { EventsController } from '../rest/events-controller.js';
import { EventsQueryService } from '../rest/events-query-service.js';
import { QueuesController } from '../rest/queues-controller.js';
import { QueuesQueryService } from '../rest/queues-query-service.js';
import { QueueMembersController } from '../rest/queue-members-controller.js';
import { QueueMembersQueryService } from '../rest/queue-members-query-service.js';
import { AddQueueMemberController } from '../rest/add-queue-member-controller.js';
import { AddQueueMemberService } from '../queues/add-queue-member-service.js';
import { RemoveQueueMemberController } from '../rest/remove-queue-member-controller.js';
import { RemoveQueueMemberService } from '../queues/remove-queue-member-service.js';
import { CreateQueueController } from '../rest/create-queue-controller.js';
import { CreateQueueService } from '../queues/create-queue-service.js';
import { DeleteQueueController } from '../rest/delete-queue-controller.js';
import { DeleteQueueService } from '../queues/delete-queue-service.js';
import { PauseQueueMemberController } from '../rest/pause-queue-member-controller.js';
import { PauseQueueMemberService } from '../queues/pause-queue-member-service.js';
import { MemberStatusController } from '../rest/member-status-controller.js';
import { MemberStatusQueryService } from '../rest/member-status-query-service.js';
import { MemberSummaryController } from '../rest/member-summary-controller.js';
import { MemberSummaryQueryService } from '../rest/member-summary-query-service.js';
import { AvailableMembersController } from '../rest/available-members-controller.js';
import { AvailableMembersQueryService } from '../rest/available-members-query-service.js';
import { UnavailableMembersController } from '../rest/unavailable-members-controller.js';
import { UnavailableMembersQueryService } from '../rest/unavailable-members-query-service.js';
import { AbandonedCallsController } from '../rest/abandoned-calls-controller.js';
import { AbandonedCallsQueryService } from '../rest/abandoned-calls-query-service.js';
import { AnsweredCallsController } from '../rest/answered-calls-controller.js';
import { AnsweredCallsQueryService } from '../rest/answered-calls-query-service.js';
import { OtherCallsController } from '../rest/other-calls-controller.js';
import { OtherCallsQueryService } from '../rest/other-calls-query-service.js';
import { CallsReportController } from '../rest/calls-report-controller.js';
import { CallsReportQueryService } from '../rest/calls-report-query-service.js';
import { ReportSummaryController } from '../rest/report-summary-controller.js';
import { ReportSummaryQueryService } from '../rest/report-summary-query-service.js';
import { DailyReportController } from '../rest/daily-report-controller.js';
import { DailyReportQueryService } from '../rest/daily-report-query-service.js';
import { HourlyReportController } from '../rest/hourly-report-controller.js';
import { HourlyReportQueryService } from '../rest/hourly-report-query-service.js';
import { MonthlyReportController } from '../rest/monthly-report-controller.js';
import { MonthlyReportQueryService } from '../rest/monthly-report-query-service.js';
import { WeeklyReportController } from '../rest/weekly-report-controller.js';
import { WeeklyReportQueryService } from '../rest/weekly-report-query-service.js';
import { QuarterlyReportController } from '../rest/quarterly-report-controller.js';
import { QuarterlyReportQueryService } from '../rest/quarterly-report-query-service.js';
import { YearlyReportController } from '../rest/yearly-report-controller.js';
import { YearlyReportQueryService } from '../rest/yearly-report-query-service.js';
import { DayOfWeekReportController } from '../rest/day-of-week-report-controller.js';
import { DayOfWeekReportQueryService } from '../rest/day-of-week-report-query-service.js';
import { BusinessHoursReportController } from '../rest/business-hours-report-controller.js';
import { BusinessHoursReportQueryService } from '../rest/business-hours-report-query-service.js';
import { QueueRankingController } from '../rest/queue-ranking-controller.js';
import { AnswerRateController } from '../rest/answer-rate-controller.js';
import { AbandonRateController } from '../rest/abandon-rate-controller.js';
import { AbandonRateQueryService } from '../rest/abandon-rate-query-service.js';
import { AnswerRateQueryService } from '../rest/answer-rate-query-service.js';
import { AnswerRateAlertsController } from '../rest/answer-rate-alerts-controller.js';
import { AnswerRateAlertsQueryService } from '../rest/answer-rate-alerts-query-service.js';
import { AbandonRateAlertsController } from '../rest/abandon-rate-alerts-controller.js';
import { AbandonRateAlertsQueryService } from '../rest/abandon-rate-alerts-query-service.js';
import { AbandonRateTrendController } from '../rest/abandon-rate-trend-controller.js';
import { AbandonRateTrendQueryService } from '../rest/abandon-rate-trend-query-service.js';
import { AnswerRateTrendController } from '../rest/answer-rate-trend-controller.js';
import { AnswerRateTrendQueryService } from '../rest/answer-rate-trend-query-service.js';
import { MonthlyAnswerRateController } from '../rest/monthly-answer-rate-controller.js';
import { MonthlyAnswerRateQueryService } from '../rest/monthly-answer-rate-query-service.js';
import { MonthlyAbandonRateController } from '../rest/monthly-abandon-rate-controller.js';
import { MonthlyAbandonRateQueryService } from '../rest/monthly-abandon-rate-query-service.js';
import { QueueRankingQueryService } from '../rest/queue-ranking-query-service.js';
import { ReportsController } from '../rest/reports-controller.js';
import { ReportsQueryService } from '../rest/reports-query-service.js';
import { RestServer } from '../rest/server.js';
import { SoftphoneController } from '../rest/softphone-controller.js';
import { SoftphoneRegistrationService } from '../sip/softphone-service.js';
import { CallsController } from '../rest/calls-controller.js';
import { CampaignsController } from '../rest/campaigns-controller.js';
import { IvrController } from '../rest/ivr-controller.js';
import { CallbacksController } from '../rest/callbacks-controller.js';
import { CallbackService } from '../callbacks/callback-service.js';
import { RecordingController } from '../rest/recording-controller.js';
import { RecordingService } from '../recording/recording-service.js';
import { StopRecordingController } from '../rest/stop-recording-controller.js';
import { StopRecordingService } from '../recording/stop-recording-service.js';
import { PauseQueueController } from '../rest/pause-queue-controller.js';
import { PauseQueueService } from '../queues/pause-queue-service.js';
import { ActiveCallsController } from '../rest/active-calls-controller.js';
import { ActiveCallsQueryService } from '../rest/active-calls-query-service.js';
import { RedirectController } from '../rest/redirect-controller.js';
import { RedirectService } from '../calls/redirect-service.js';
import { HangupController } from '../rest/hangup-controller.js';
import { HangupService } from '../calls/hangup-service.js';
import { TransferController } from '../rest/transfer-controller.js';
import { TransferService } from '../calls/transfer-service.js';
import { ConferenceController } from '../rest/conference-controller.js';
import { ConferenceService } from '../calls/conference-service.js';
import { UnconferenceController } from '../rest/unconference-controller.js';
import { UnconferenceService } from '../calls/unconference-service.js';
import { IvrNavigationService } from '../ivr/ivr-navigation-service.js';
import { OutboundOriginateService } from '../calls/originate-service.js';
import { OutboundCampaignService } from '../campaigns/campaign-service.js';
import { MetricsRegistry } from '../monitoring/metrics-registry.js';
import { toCallState } from '../realtime/call-state.js';
import { buildLokiPayload } from '../monitoring/loki-payload.js';
import type { CallStateEvent } from '../realtime/call-state.js';
import { renderPanelPage } from './panel.js';
import { renderSupervisorPanel } from './supervisor-panel.js';
import type { QueueStatsRow } from './supervisor-panel.js';
import type { AppConfig } from './config.js';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * Znajduje bundle klienta socket.io, idąc w górę drzewa katalogów, aż trafi na `apps/frontend/public/socket.io.js`.
 * Działa jednakowo dla źródła (src/app) i dla kompilatu (dist/src/app), więc ścieżka względna nigdy się nie rozjedzie.
 */
function resolveSocketIoBundle(): string | null {
  let dir = here;
  for (let i = 0; i < 6; i += 1) {
    const candidate = path.join(dir, 'apps', 'frontend', 'public', 'socket.io.js');
    if (existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

/** Minimalny kontrakt puli PG (strukturalnie zgodny z pg.Pool) — bez zależności w kodzie domenowym. */
interface PgLikePool {
  query(sql: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
  end(): Promise<void>;
}

/** Pula zwracająca puste wyniki, gdy baza nie jest skonfigurowana (degradacja bez przerywania rozmów). */
const EMPTY_POOL: PgLikePool = {
  query: async () => ({ rows: [], rowCount: 0 }),
  end: async () => {},
};

/**
 * Kompozycja aplikacji (composition root).
 *
 * Jedyne źródło prawdy o zdarzeniach: AmiClient → (idempotentny zapis do PG) → RealtimeService → Socket.IO `call-state`.
 * Zgodnie z AGENTS.md każda warstwa jest odizolowana błędami: awaria zapisu do bazy, renderu HTTP
 * ani frontendu NIGDY nie przerywa trwających rozmów (telephony żyje w Asterisku, nie w Node).
 */
export class Application {
  private readonly ami: AmiClient;
  private readonly store: AmiEventStore | null;
  private readonly reportWriter: QueueReportWriter | null;
  private readonly pool: PgLikePool | null;
  private readonly rest: RestServer;
  private readonly realtime = new RealtimeService();
  private readonly gateway = new SocketIoGateway(this.realtime);
  private readonly metrics = new MetricsRegistry();
  private readonly lokiUrl: string | null;
  private httpServer: http.Server | null = null;

  constructor(config: AppConfig) {
    // Pula PG tworzona tylko gdy konfiguracja wskazuje bazę; błąd tworzenia = degradacja, nie awaria.
    this.pool = config.databaseUrl === undefined ? null : Application.tryCreatePool(config.databaseUrl);
    this.store = this.pool === null ? null : new AmiEventStore(this.pool);
    this.reportWriter = this.pool === null ? null : new QueueReportWriter(this.pool);

    this.ami = new AmiClient({
      host: config.amiHost,
      port: config.amiPort,
      username: config.amiUsername,
      secret: config.amiSecret,
    });

    // Metryki Prometheus (Etap 5): liczniki zdarzeń potoku — rejestr jest czysty, więc jego
    // obecność/brak nigdy nie wpływa na trwające rozmowy (AGENTS.md).
    this.metrics.register({ name: 'asterisk_events_received_total', help: 'Zdarzenia AMI wpłynęły do potoku', type: 'counter' });
    this.metrics.register({ name: 'asterisk_events_saved_total', help: 'Zdarzenia zapisane do PG (idempotentnie)', type: 'counter' });
    this.metrics.register({ name: 'queue_reports_derived_total', help: 'Wiersze raportów kolejek wyznaczone z DialEnd', type: 'counter' });

    // Etap 5 (Loki): opcjonalny adres push API. Brak lub awaria = tylko degradacja logów, rozmowy żyją dalej.
    this.lokiUrl = config.lokiUrl === undefined ? null : config.lokiUrl;

    // Potok zdarzeń: zapis do PG jest idempotentny (ON CONFLICT DO NOTHING); wyjątki są gaszone,
    // żeby awaria zapisu nigdy nie przeniosła się na trwającą rozmowę w Asterisku.
    this.ami.onEvent((record) => {
      this.metrics.increment('asterisk_events_received_total', { event: record.event });
      if (this.store !== null) {
        void this.store
          .save(record)
          .then(() => this.metrics.increment('asterisk_events_saved_total', { event: record.event }))
          .catch(() => undefined);
      }
      // Etap 4: z DialEnd wyprowadzamy wiersz raportu kolejki (idempotentny — ON CONFLICT DO NOTHING).
      if (this.reportWriter !== null) {
        const derived = deriveQueueReport(record);
        if (derived !== null) {
          this.metrics.increment('queue_reports_derived_total', { outcome: derived.outcome });
          void this.reportWriter.write(derived).catch(() => undefined);
        }
      }
      try {
        this.realtime.publish(record);
      } catch {
        // Rozgłoszenie jest transportem; jego awaria nie może przerwać rozmów (AGENTS.md).
      }
      this.pushToLoki(record);
    });

    // Kontrolery REST: gdy baza nie jest skonfigurowana, zwracają puste wyniki (degradacja), nie błąd 500.
    const queryPool = this.pool ?? EMPTY_POOL;
    this.rest = new RestServer(
      new EventsController(new EventsQueryService(queryPool)),
      new QueuesController(new QueuesQueryService(queryPool)),
      new ReportsController(new ReportsQueryService(queryPool)),
      // Rejestracja softphone'ów (PJSIP): best-effort — błąd nie przerywa rozmów (AGENTS.md).
      new SoftphoneController(new SoftphoneRegistrationService(config.sipHost ?? '127.0.0.1', config.sipPort ?? 5060)),
      // Outbound origination przez AMI Action: Originate (best-effort, AGENTS.md).
      new CallsController(new OutboundOriginateService(this.ami)),
      // Kampanie outbound (group dial): seria celów, best-effort per cel (AGENTS.md).
      new CampaignsController(new OutboundCampaignService(new OutboundOriginateService(this.ami))),
      // IVR: translacja DTMF -> kolejka docelowa (best-effort, AGENTS.md).
      new IvrController(new IvrNavigationService(new OutboundOriginateService(this.ami))),
      // Callback klienta: żądanie oddzwonienia (best-effort, AGENTS.md).
      // CallbackService wysyła przez surowy port akcji (AmiClient.sendRawAction), bo buduje własną akcje Originate.
      new CallbacksController(new CallbackService(this.ami)),
      // Nagrywanie rozmów (Etap 1): sterowanie nagrywaniem przez AMI Action: MixMonitor (best-effort, AGENTS.md).
      new RecordingController(new RecordingService(this.ami)),
      // Przekierowanie trwającej rozmowy: AMI Action: Redirect (best-effort, AGENTS.md).
      new RedirectController(new RedirectService(this.ami)),
      // Zatrzymanie nagrywania: AMI Action: StopMixMonitor (best-effort, AGENTS.md).
      new StopRecordingController(new StopRecordingService(this.ami)),
      // Wstrzymanie/wznowienie kolejki: AMI Action: QueuePause (best-effort, AGENTS.md).
      new PauseQueueController(new PauseQueueService(this.ami)),
      // Podgląd aktywnych rozmów: czyste zapytanie do asterisk_events (tylko odczyt, bez sterowania).
      new ActiveCallsController(new ActiveCallsQueryService(queryPool)),
      // Kończenie aktywnej rozmowy: AMI Action: Redirect do kontekstu hangup (best-effort, AGENTS.md).
      new HangupController(new HangupService(this.ami)),
      // Transfer rozmowy: AMI Action: Redirect do kontekstu transfer (best-effort, AGENTS.md).
      new TransferController(new TransferService(this.ami)),
      // 3-way conference: AMI Action: Redirect do kontekstu conference (best-effort, AGENTS.md).
      new ConferenceController(new ConferenceService(this.ami)),
      // Opuszczenie konference (unconference): AMI Action: Redirect do kontekstu unconference (best-effort, AGENTS.md).
      new UnconferenceController(new UnconferenceService(this.ami)),
      // Członkowie kolejki (GET /api/v1/queues/members): tylko odczyt SELECT — nie przerywa rozmów (AGENTS.md).
      new QueueMembersController(new QueueMembersQueryService(queryPool)),
      // Dodawanie członka do kolejki (POST /api/v1/queues/members): insert do queue_members
      // dotyczy wyłącznie przyszłych rozmów; best-effort — błąd zapisu nie przerywa rozmów (AGENTS.md).
      new AddQueueMemberController(new AddQueueMemberService(queryPool)),
      // Usuwanie członka kolejki (POST /api/v1/queues/members/remove): DELETE z queue_members
      // dotyczy wyłącznie przyszłych rozmów; best-effort — błąd zapisu nie przerywa rozmów (AGENTS.md).
      new RemoveQueueMemberController(new RemoveQueueMemberService(queryPool)),
      // Tworzenie kolejki (POST /api/v1/queues): insert do `queues` dotyczy wyłącznie przyszłych
      // rozmów; best-effort — błąd zapisu nie przerywa rozmów (AGENTS.md).
      new CreateQueueController(new CreateQueueService(queryPool)),
      // Usuwanie kolejki (POST /api/v1/queues/delete): DELETE z `queues`/`queue_members`/`queue_call_reports`
      // dotyczy wyłącznie przyszłych rozmów; best-effort — błąd zapisu nie przerywa rozmów (AGENTS.md).
      new DeleteQueueController(new DeleteQueueService(queryPool)),
      // Wstrzymanie/wznowienie pojedynczego członka kolejki (POST /api/v1/queues/members/pause):
      // UPDATE queue_members.paused dotyczy wyłącznie przyszłych rozmów; best-effort (AGENTS.md).
      new PauseQueueMemberController(new PauseQueueMemberService(queryPool)),
      // Podgląd stanu członków kolejki (GET /api/v1/queues/members/status): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new MemberStatusController(new MemberStatusQueryService(queryPool)),
      // Agregacja stanu członków kolejki (GET /api/v1/queues/members/summary): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new MemberSummaryController(new MemberSummaryQueryService(queryPool)),
      // Podgląd dostępnych (niepauzowanych) członków kolejki (GET /api/v1/queues/members/available):
      // tylko odczyt SELECT — nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new AvailableMembersController(new AvailableMembersQueryService(queryPool)),
      // Podgląd niedostępnych (wstrzymanych) członków kolejki (GET /api/v1/queues/members/unavailable):
      // tylko odczyt SELECT — nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new UnavailableMembersController(new UnavailableMembersQueryService(queryPool)),
      // Szczegóły porzuconych rozmów (GET /api/v1/reports/abandoned-calls): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new AbandonedCallsController(new AbandonedCallsQueryService(queryPool)),
      // Szczegóły odebranych rozmów (GET /api/v1/reports/answered-calls): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new AnsweredCallsController(new AnsweredCallsQueryService(queryPool)),
      // Szczegóły rozmów z nieznanym wynikiem (GET /api/v1/reports/other-calls): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new OtherCallsController(new OtherCallsQueryService(queryPool)),
      // Szczegóły wszystkich rozmów (GET /api/v1/reports/calls): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new CallsReportController(new CallsReportQueryService(queryPool)),
      // Zbiorcza statystyka raportów (GET /api/v1/reports/summary): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new ReportSummaryController(new ReportSummaryQueryService(queryPool)),
      // Dzienny podział statystyki raportów (GET /api/v1/reports/daily): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new DailyReportController(new DailyReportQueryService(queryPool)),
      // Godzinowy podział statystyki raportów (GET /api/v1/reports/hourly): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new HourlyReportController(new HourlyReportQueryService(queryPool)),
      // Miesięczny podział statystyki raportów (GET /api/v1/reports/monthly): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new MonthlyReportController(new MonthlyReportQueryService(queryPool)),
      // Tygodniowy podział statystyki raportów (GET /api/v1/reports/weekly): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new WeeklyReportController(new WeeklyReportQueryService(queryPool)),
      // Kwartalny podział statystyki raportów (GET /api/v1/reports/quarterly): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new QuarterlyReportController(new QuarterlyReportQueryService(queryPool)),
      // Roczny podział statystyki raportów (GET /api/v1/reports/yearly): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new YearlyReportController(new YearlyReportQueryService(queryPool)),
      // Podział statystyki raportów według dnia tygodnia (GET /api/v1/reports/day-of-week): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new DayOfWeekReportController(new DayOfWeekReportQueryService(queryPool)),
      // Podział statystyki raportów według godzin pracy biura (GET /api/v1/reports/business-hours): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new BusinessHoursReportController(new BusinessHoursReportQueryService(queryPool)),
      // Ranking kolejek wg statystyki raportów (GET /api/v1/reports/queue-ranking): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new QueueRankingController(new QueueRankingQueryService(queryPool)),
      // Wskaźnik odebrań answer rate (GET /api/v1/reports/answer-rate): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new AnswerRateController(new AnswerRateQueryService(queryPool)),
      // Wskaźnik porzuceń abandon rate (GET /api/v1/reports/abandon-rate): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new AbandonRateController(new AbandonRateQueryService(queryPool)),
      // Alerty progowe wskaźnika odebrań (GET /api/v1/reports/answer-rate-alerts): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new AnswerRateAlertsController(new AnswerRateAlertsQueryService(queryPool)),
      // Alerty progowe wskaźnika porzuceń (GET /api/v1/reports/abandon-rate-alerts): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new AbandonRateAlertsController(new AbandonRateAlertsQueryService(queryPool)),
      // Dzienny trend wskaźnika porzuceń (GET /api/v1/reports/abandon-rate-trend): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new AbandonRateTrendController(new AbandonRateTrendQueryService(queryPool)),
      // Dzienny trend wskaźnika odebrań (GET /api/v1/reports/answer-rate-trend): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new AnswerRateTrendController(new AnswerRateTrendQueryService(queryPool)),
      // Miesięczny trend wskaźnika odebrań (GET /api/v1/reports/monthly-answer-rate): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new MonthlyAnswerRateController(new MonthlyAnswerRateQueryService(queryPool)),
      // Miesięczny trend wskaźnika porzuceń (GET /api/v1/reports/monthly-abandon-rate): tylko odczyt SELECT —
      // nie przerywa rozmów; błąd zapytania jest gaszony (degradacja, AGENTS.md).
      new MonthlyAbandonRateController(new MonthlyAbandonRateQueryService(queryPool)),
    );
  }

  private static tryCreatePool(connectionString: string): PgLikePool {
    try {
      return new Pool({ connectionString });
    } catch {
      return EMPTY_POOL;
    }
  }

  async start(): Promise<http.Server> {
    const server = http.createServer((req: IncomingMessage, res: ServerResponse) => {
      void this.route(req, res).catch(() => {
        // Awaria trasowania/renderu nie przerywa rozmów; klient dostaje 500 i koniec.
        if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'internal_error' }));
      });
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => resolve());
    });
    this.httpServer = server;
    this.gateway.attach(server);
    this.ami.connect();
    return server;
  }

  async stop(): Promise<void> {
    this.ami.close();
    await this.gateway.close();
    if (this.pool !== null) await this.pool.end().catch(() => undefined);
    await new Promise<void>((resolve) => {
      if (this.httpServer !== null) this.httpServer.close(() => resolve());
      else resolve();
    });
    this.httpServer = null;
  }

  private async route(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderPanelPage(await this.recentEvents()));
      return;
    }
    if (url.pathname === '/supervisor' && req.method === 'GET') {
      // Etap 5 (panel kierownika): agregacja statystyk kolejek z queue_call_reports.
      // Awaria zapywania/renderu jest gaszona — degradacja, nie przerwanie rozmów (AGENTS.md).
      let rows: QueueStatsRow[] = [];
      try {
        rows = await this.queueStats();
      } catch {
        rows = [];
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderSupervisorPanel(rows));
      return;
    }
    if (url.pathname === '/socket.io/socket.io.js' && req.method === 'GET') {
      const bundlePath = resolveSocketIoBundle();
      if (bundlePath === null) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'not_found' }));
        return;
      }
      try {
        const bundle = await readFile(bundlePath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(bundle);
      } catch {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'not_found' }));
      }
      return;
    }
    if (url.pathname === '/metrics' && req.method === 'GET') {
      // Eksposition format (text/plain; version=0.0.4) — zgodny z Prometheus scrape.
      res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' });
      res.end(this.metrics.render());
      return;
    }
    if (url.pathname.startsWith('/api/v1/')) {
      await this.rest.handle(req, res);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  }

  /**
   * Wysyła zdarzenie do Loki (Etap 5). Best-effort: każdy błąd jest gaszony,
   * bo logi nie mogą przerywać rozmów (AGENTS.md). Zwraca false, gdy wysyłka nie powiodła się.
   */
  private async pushToLoki(record: AmiEventRecord): Promise<boolean> {
    if (this.lokiUrl === null) return true;
    try {
      const res = await fetch(this.lokiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildLokiPayload([toCallState(record)], record.receivedAt)),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  /** Statystyki kolejek dla panelu kierownika: agregacja answered/abandoned/other per kolejka. */
  private async queueStats(): Promise<QueueStatsRow[]> {
    if (this.pool === null) return [];
    const result = await this.pool.query(
      `SELECT q.name AS "queueName",
              COUNT(*) FILTER (WHERE r.outcome = 'answered')::int AS answered,
              COUNT(*) FILTER (WHERE r.outcome = 'abandoned')::int AS abandoned,
              COUNT(*) FILTER (WHERE r.outcome = 'other')::int AS other
       FROM queue_call_reports r JOIN queues q ON q.id = r.queue_id
       GROUP BY q.id, q.name ORDER BY q.name`,
      [],
    );
    return result.rows.map((row) => ({
      queueName: String(row.queueName ?? ''),
      answered: Number(row.answered ?? 0),
      abandoned: Number(row.abandoned ?? 0),
      other: Number(row.other ?? 0),
    }));
  }

  /** Początkowa historia widoku panelu: ostatnie zdarzenia z PG, jeśli baza jest skonfigurowana. */
  private async recentEvents(): Promise<CallStateEvent[]> {
    if (this.pool === null) return [];
    try {
      const result = await this.pool.query(
        `SELECT event, headers->>'Channel' AS channel, headers->>'Caller' AS caller,
                headers->>'UniqueId' AS unique_id, received_at
         FROM asterisk_events ORDER BY received_at DESC LIMIT 20`,
        [],
      );
      return result.rows.map((row) => ({
        event: String(row.event),
        channel: row.channel == null ? null : String(row.channel),
        caller: row.caller == null ? null : String(row.caller),
        uniqueId: row.unique_id == null ? null : String(row.unique_id),
        at: row.received_at instanceof Date ? row.received_at.toISOString() : String(row.received_at),
      }));
    } catch {
      return [];
    }
  }
}