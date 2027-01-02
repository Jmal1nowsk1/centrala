import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { EventsController } from './events-controller.js';
import type { QueuesController } from './queues-controller.js';
import type { ReportsController } from './reports-controller.js';
import type { SoftphoneController } from './softphone-controller.js';
import type { CallsController } from './calls-controller.js';
import type { CampaignsController } from './campaigns-controller.js';
import type { IvrController } from './ivr-controller.js';
import type { CallbacksController } from './callbacks-controller.js';
import type { RecordingController } from './recording-controller.js';
import type { RedirectController } from './redirect-controller.js';
import type { StopRecordingController } from './stop-recording-controller.js';
import type { PauseQueueController } from './pause-queue-controller.js';
import type { ActiveCallsController } from './active-calls-controller.js';
import type { HangupController } from './hangup-controller.js';
import type { TransferController } from './transfer-controller.js';
import type { ConferenceController } from './conference-controller.js';
import type { UnconferenceController } from './unconference-controller.js';
import type { QueueMembersController } from './queue-members-controller.js';
import type { AddQueueMemberController } from './add-queue-member-controller.js';
import type { RemoveQueueMemberController } from './remove-queue-member-controller.js';
import type { CreateQueueController } from './create-queue-controller.js';
import type { DeleteQueueController } from './delete-queue-controller.js';
import type { PauseQueueMemberController } from './pause-queue-member-controller.js';
import type { MemberStatusController } from './member-status-controller.js';
import type { MemberSummaryController } from './member-summary-controller.js';
import type { AvailableMembersController } from './available-members-controller.js';
import type { UnavailableMembersController } from './unavailable-members-controller.js';
import type { AbandonedCallsController } from './abandoned-calls-controller.js';
import type { AnsweredCallsController } from './answered-calls-controller.js';
import type { OtherCallsController } from './other-calls-controller.js';
import type { CallsReportController } from './calls-report-controller.js';
import type { ReportSummaryController } from './report-summary-controller.js';
import type { DailyReportController } from './daily-report-controller.js';
import type { HourlyReportController } from './hourly-report-controller.js';
import type { MonthlyReportController } from './monthly-report-controller.js';
import type { WeeklyReportController } from './weekly-report-controller.js';
import type { QuarterlyReportController } from './quarterly-report-controller.js';
import type { YearlyReportController } from './yearly-report-controller.js';
import type { DayOfWeekReportController } from './day-of-week-report-controller.js';
import type { BusinessHoursReportController } from './business-hours-report-controller.js';
import type { QueueRankingController } from './queue-ranking-controller.js';
import type { AnswerRateController } from './answer-rate-controller.js';
import type { AbandonRateController } from './abandon-rate-controller.js';
import type { AnswerRateAlertsController } from './answer-rate-alerts-controller.js';
import type { AbandonRateAlertsController } from './abandon-rate-alerts-controller.js';
import type { AbandonRateTrendController } from './abandon-rate-trend-controller.js';
import type { AnswerRateTrendController } from './answer-rate-trend-controller.js';
import type { MonthlyAnswerRateController } from './monthly-answer-rate-controller.js';
import type { MonthlyAbandonRateController } from './monthly-abandon-rate-controller.js';

/**
 * Serwer HTTP = tylko transport. Trasowanie do kontrolera (transport-only per AGENTS.md).
 */
export class RestServer {
  constructor(
    private readonly controller: EventsController,
    private readonly queuesController?: QueuesController,
    private readonly reportsController?: ReportsController,
    private readonly softphoneController?: SoftphoneController,
    private readonly callsController?: CallsController,
    private readonly campaignsController?: CampaignsController,
    private readonly ivrController?: IvrController,
    private readonly callbacksController?: CallbacksController,
    private readonly recordingController?: RecordingController,
    private readonly redirectController?: RedirectController,
    private readonly stopRecordingController?: StopRecordingController,
    private readonly pauseQueueController?: PauseQueueController,
    private readonly activeCallsController?: ActiveCallsController,
    private readonly hangupController?: HangupController,
    private readonly transferController?: TransferController,
    private readonly conferenceController?: ConferenceController,
    private readonly unconferenceController?: UnconferenceController,
    private readonly queueMembersController?: QueueMembersController,
    private readonly addQueueMemberController?: AddQueueMemberController,
    private readonly removeQueueMemberController?: RemoveQueueMemberController,
    private readonly createQueueController?: CreateQueueController,
    private readonly deleteQueueController?: DeleteQueueController,
    private readonly pauseQueueMemberController?: PauseQueueMemberController,
    private readonly memberStatusController?: MemberStatusController,
    private readonly memberSummaryController?: MemberSummaryController,
    private readonly availableMembersController?: AvailableMembersController,
    private readonly unavailableMembersController?: UnavailableMembersController,
    private readonly abandonedCallsController?: AbandonedCallsController,
    private readonly answeredCallsController?: AnsweredCallsController,
    private readonly otherCallsController?: OtherCallsController,
    private readonly callsReportController?: CallsReportController,
    private readonly reportSummaryController?: ReportSummaryController,
    private readonly dailyReportController?: DailyReportController,
    private readonly hourlyReportController?: HourlyReportController,
    private readonly monthlyReportController?: MonthlyReportController,
    private readonly weeklyReportController?: WeeklyReportController,
    private readonly quarterlyReportController?: QuarterlyReportController,
    private readonly yearlyReportController?: YearlyReportController,
    private readonly dayOfWeekReportController?: DayOfWeekReportController,
    private readonly businessHoursReportController?: BusinessHoursReportController,
    private readonly queueRankingController?: QueueRankingController,
    private readonly answerRateController?: AnswerRateController,
    private readonly abandonRateController?: AbandonRateController,
    private readonly answerRateAlertsController?: AnswerRateAlertsController,
    private readonly abandonRateAlertsController?: AbandonRateAlertsController,
    private readonly abandonRateTrendController?: AbandonRateTrendController,
    private readonly answerRateTrendController?: AnswerRateTrendController,
    private readonly monthlyAnswerRateController?: MonthlyAnswerRateController,
    private readonly monthlyAbandonRateController?: MonthlyAbandonRateController,
  ) {}

  async start(port: number, host = '127.0.0.1'): Promise<http.Server> {
    const server = http.createServer((req: IncomingMessage, res: ServerResponse) => {
      void this.handle(req, res);
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => resolve());
    });
    return server;
  }

  /**
   * Punkt wejścia trasowania (publiczne, by composition root mógł Delegować REST
   * do swojego serwera HTTP zamiast odpalać osobny RestServer).
   */
  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/api/v1/events' && req.method === 'GET') {
      await this.controller.list(req, res);
      return;
    }
    if (this.queuesController && url.pathname === '/api/v1/queues' && req.method === 'GET') {
      await this.queuesController.list(req, res);
      return;
    }
    if (this.createQueueController && url.pathname === '/api/v1/queues' && req.method === 'POST') {
      await this.createQueueController.createQueue(req, res);
      return;
    }
    if (this.deleteQueueController && url.pathname === '/api/v1/queues/delete' && req.method === 'POST') {
      await this.deleteQueueController.deleteQueue(req, res);
      return;
    }
    if (this.pauseQueueMemberController && url.pathname === '/api/v1/queues/members/pause' && req.method === 'POST') {
      await this.pauseQueueMemberController.setMemberPaused(req, res);
      return;
    }
    if (this.reportsController && url.pathname === '/api/v1/reports/queues' && req.method === 'GET') {
      await this.reportsController.list(req, res);
      return;
    }
    if (this.abandonedCallsController && url.pathname === '/api/v1/reports/abandoned-calls' && req.method === 'GET') {
      await this.abandonedCallsController.listAbandonedCalls(req, res);
      return;
    }
    if (this.answeredCallsController && url.pathname === '/api/v1/reports/answered-calls' && req.method === 'GET') {
      await this.answeredCallsController.listAnsweredCalls(req, res);
      return;
    }
    if (this.otherCallsController && url.pathname === '/api/v1/reports/other-calls' && req.method === 'GET') {
      await this.otherCallsController.listOtherCalls(req, res);
      return;
    }
    if (this.callsReportController && url.pathname === '/api/v1/reports/calls' && req.method === 'GET') {
      await this.callsReportController.listCalls(req, res);
      return;
    }
    if (this.reportSummaryController && url.pathname === '/api/v1/reports/summary' && req.method === 'GET') {
      await this.reportSummaryController.summary(req, res);
      return;
    }
    if (this.dailyReportController && url.pathname === '/api/v1/reports/daily' && req.method === 'GET') {
      await this.dailyReportController.listDailyReports(req, res);
      return;
    }
    if (this.hourlyReportController && url.pathname === '/api/v1/reports/hourly' && req.method === 'GET') {
      await this.hourlyReportController.listHourlyReports(req, res);
      return;
    }
    if (this.monthlyReportController && url.pathname === '/api/v1/reports/monthly' && req.method === 'GET') {
      await this.monthlyReportController.listMonthlyReports(req, res);
      return;
    }
    if (this.weeklyReportController && url.pathname === '/api/v1/reports/weekly' && req.method === 'GET') {
      await this.weeklyReportController.listWeeklyReports(req, res);
      return;
    }
    if (this.quarterlyReportController && url.pathname === '/api/v1/reports/quarterly' && req.method === 'GET') {
      await this.quarterlyReportController.listQuarterlyReports(req, res);
      return;
    }
    if (this.yearlyReportController && url.pathname === '/api/v1/reports/yearly' && req.method === 'GET') {
      await this.yearlyReportController.listYearlyReports(req, res);
      return;
    }
    if (this.dayOfWeekReportController && url.pathname === '/api/v1/reports/day-of-week' && req.method === 'GET') {
      await this.dayOfWeekReportController.listDayOfWeekReports(req, res);
      return;
    }
    if (this.businessHoursReportController && url.pathname === '/api/v1/reports/business-hours' && req.method === 'GET') {
      await this.businessHoursReportController.listBusinessHoursReports(req, res);
      return;
    }
    if (this.queueRankingController && url.pathname === '/api/v1/reports/queue-ranking' && req.method === 'GET') {
      await this.queueRankingController.listQueueRanking(req, res);
      return;
    }
    if (this.answerRateController && url.pathname === '/api/v1/reports/answer-rate' && req.method === 'GET') {
      await this.answerRateController.getAnswerRate(req, res);
      return;
    }
    if (this.abandonRateController && url.pathname === '/api/v1/reports/abandon-rate' && req.method === 'GET') {
      await this.abandonRateController.getAbandonRate(req, res);
      return;
    }
    if (this.answerRateAlertsController && url.pathname === '/api/v1/reports/answer-rate-alerts' && req.method === 'GET') {
      await this.answerRateAlertsController.listAnswerRateAlerts(req, res);
      return;
    }
    if (this.abandonRateAlertsController && url.pathname === '/api/v1/reports/abandon-rate-alerts' && req.method === 'GET') {
      await this.abandonRateAlertsController.listAbandonRateAlerts(req, res);
      return;
    }
    if (this.abandonRateTrendController && url.pathname === '/api/v1/reports/abandon-rate-trend' && req.method === 'GET') {
      await this.abandonRateTrendController.listAbandonRateTrend(req, res);
      return;
    }
    if (this.answerRateTrendController && url.pathname === '/api/v1/reports/answer-rate-trend' && req.method === 'GET') {
      await this.answerRateTrendController.listAnswerRateTrend(req, res);
      return;
    }
    if (this.monthlyAnswerRateController && url.pathname === '/api/v1/reports/monthly-answer-rate' && req.method === 'GET') {
      await this.monthlyAnswerRateController.listMonthlyAnswerRate(req, res);
      return;
    }
    if (this.monthlyAbandonRateController && url.pathname === '/api/v1/reports/monthly-abandon-rate' && req.method === 'GET') {
      await this.monthlyAbandonRateController.listMonthlyAbandonRate(req, res);
      return;
    }
    if (this.softphoneController && url.pathname === '/api/v1/sip/register' && req.method === 'POST') {
      await this.softphoneController.register(req, res);
      return;
    }
    if (this.callsController && url.pathname === '/api/v1/calls/originate' && req.method === 'POST') {
      await this.callsController.originate(req, res);
      return;
    }
    if (this.campaignsController && url.pathname === '/api/v1/campaigns/dial' && req.method === 'POST') {
      await this.campaignsController.dialCampaign(req, res);
      return;
    }
    if (this.ivrController && url.pathname === '/api/v1/ivr/navigate' && req.method === 'POST') {
      await this.ivrController.navigate(req, res);
      return;
    }
    if (this.callbacksController && url.pathname === '/api/v1/callbacks/request' && req.method === 'POST') {
      await this.callbacksController.requestCallback(req, res);
      return;
    }
    if (this.recordingController && url.pathname === '/api/v1/calls/record' && req.method === 'POST') {
      await this.recordingController.startRecording(req, res);
      return;
    }
    if (this.redirectController && url.pathname === '/api/v1/calls/redirect' && req.method === 'POST') {
      await this.redirectController.redirect(req, res);
      return;
    }
    if (this.stopRecordingController && url.pathname === '/api/v1/calls/stop-record' && req.method === 'POST') {
      await this.stopRecordingController.stopRecording(req, res);
      return;
    }
    if (this.pauseQueueController && url.pathname === '/api/v1/queues/pause' && req.method === 'POST') {
      await this.pauseQueueController.pauseQueue(req, res);
      return;
    }
    if (this.activeCallsController && url.pathname === '/api/v1/calls/active' && req.method === 'GET') {
      await this.activeCallsController.listActive(req, res);
      return;
    }
    if (this.hangupController && url.pathname === '/api/v1/calls/hangup' && req.method === 'POST') {
      await this.hangupController.hangup(req, res);
      return;
    }
    if (this.transferController && url.pathname === '/api/v1/calls/transfer' && req.method === 'POST') {
      await this.transferController.transfer(req, res);
      return;
    }
    if (this.conferenceController && url.pathname === '/api/v1/calls/conference' && req.method === 'POST') {
      await this.conferenceController.conference(req, res);
      return;
    }
    if (this.unconferenceController && url.pathname === '/api/v1/calls/unconference' && req.method === 'POST') {
      await this.unconferenceController.unconference(req, res);
      return;
    }
    if (this.memberStatusController && url.pathname === '/api/v1/queues/members/status' && req.method === 'GET') {
      await this.memberStatusController.listMemberStatus(req, res);
      return;
    }
    if (this.memberSummaryController && url.pathname === '/api/v1/queues/members/summary' && req.method === 'GET') {
      await this.memberSummaryController.listMemberSummary(req, res);
      return;
    }
    if (this.availableMembersController && url.pathname === '/api/v1/queues/members/available' && req.method === 'GET') {
      await this.availableMembersController.listAvailableMembers(req, res);
      return;
    }
    if (this.unavailableMembersController && url.pathname === '/api/v1/queues/members/unavailable' && req.method === 'GET') {
      await this.unavailableMembersController.listUnavailableMembers(req, res);
      return;
    }
    if (this.queueMembersController && url.pathname === '/api/v1/queues/members' && req.method === 'GET') {
      await this.queueMembersController.listMembers(req, res);
      return;
    }
    if (this.addQueueMemberController && url.pathname === '/api/v1/queues/members' && req.method === 'POST') {
      await this.addQueueMemberController.addMember(req, res);
      return;
    }
    if (this.removeQueueMemberController && url.pathname === '/api/v1/queues/members/remove' && req.method === 'POST') {
      await this.removeQueueMemberController.removeMember(req, res);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  }
}