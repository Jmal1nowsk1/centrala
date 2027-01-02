import type { OriginateDispatcher } from '../calls/originate-service.js';
import type { OriginateInput } from '../calls/originate-message.js';

export interface CampaignTarget {
  /** Kanał docelowy, np. "PJSIP/101". */
  channel: string;
  /** Numer docelowy (pole Extn akcji Originate). */
  extension: string;
  /** Limit sekund na odebranie (opcjonalny). */
  timeoutSeconds?: number | undefined;
}

export interface CampaignResult {
  total: number;
  ok: number;
  failed: number;
}

/**
 * Kampanie outbound (group dial):serwer wysyła serię akcji AMI Originate dla listy celów.
 *
 * Zgodnie z AGENTS.md: błąd przy jednym celu NIE przerywa wysyłki dla pozostałych celów —
 * każdy cel jest traktowany niezależnie (best-effort), a wyjątki z transportu są gaszone.
 */
export class OutboundCampaignService {
  constructor(private readonly dispatcher: OriginateDispatcher) {}

  async dialCampaign(targets: CampaignTarget[]): Promise<CampaignResult> {
    let ok = 0;
    let failed = 0;
    for (const target of targets) {
      const input: OriginateInput = {
        channel: target.channel,
        extension: target.extension,
        ...(target.timeoutSeconds === undefined ? {} : { timeoutSeconds: target.timeoutSeconds }),
      };
      try {
        const result = await this.dispatcher.originate(input);
        if (result.ok) ok += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
    }
    return { total: targets.length, ok, failed };
  }
}