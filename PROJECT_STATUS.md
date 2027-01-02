# PROJECT_STATUS — stan na 2027-01-02 (iteracja 63)

## Zrobione (zweryfikowane)
- Etap 1 (miesięczny trend wskaźnika porzuceń abandon rate, iteracja 63): `rest/validation.ts`
  (`monthlyAbandonRateQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/monthly-abandon-rate-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY month` — szeregowy podział miesięczny z wskaźnikiem abandonRate = abandoned/total
  (0 gdy w danym miesiącu brak rozmów); komplementuje `GET /api/v1/reports/monthly-answer-rate`
  (miesięczny szereg odebrań), `GET /api/v1/reports/abandon-rate-trend` (dzienny szereg) oraz
  `GET /api/v1/reports/monthly` (podział liczników answered/abandoned/other); best-effort —
  błąd zapytania zwraca pustą serię, rozmowy nietknięte, AGENTS.md) +
  `rest/monthly-abandon-rate-controller.ts` (zod) +
  trasa `GET /api/v1/reports/monthly-abandon-rate` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z GROUP BY month + 1 brak filtrów +
  walidacja 400 + best-effort przy awarii bazy). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 360/360 zielone (frontend bez zmian, typecheck czysty).
- Etap 1 (miesięczny trend wskaźnika odebrań answer rate, iteracja 62): `rest/validation.ts`
  (`monthlyAnswerRateQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/monthly-answer-rate-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY month` — szeregowy podział miesięczny z wskaźnikiem answerRate =
  answered/total (0 gdy w danym miesiącu brak rozmów); komplementuje
  `GET /api/v1/reports/answer-rate-trend` (dzienny szereg) i `GET /api/v1/reports/monthly`
  (podział liczników answered/abandoned/other); best-effort — błąd zapytania zwraca pustą serię,
  rozmowy nietknięte, AGENTS.md) + `rest/monthly-answer-rate-controller.ts` (zod) +
  trasa `GET /api/v1/reports/monthly-answer-rate` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z GROUP BY month + 1 brak filtrów +
  walidacja 400 + best-effort przy awarii bazy). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 354/354 zielone (frontend bez zmian, typecheck czysty).
- Etap 1 (dzienny trend wskaźnika odebrań answer rate, iteracja 61): `rest/validation.ts`
  (`answerRateTrendQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/answer-rate-trend-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY occurred_at::date` — szeregowy podział dzienny z wskaźnikiem answerRate =
  answered/total (0 gdy w danym dniu brak rozmów); komplementuje `GET /api/v1/reports/answer-rate`
  i `GET /api/v1/reports/daily`; best-effort — błąd zapytania zwraca pustą serię, rozmowy nietknięte,
  AGENTS.md) + `rest/answer-rate-trend-controller.ts` (zod) +
  trasa `GET /api/v1/reports/answer-rate-trend` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z GROUP BY day + 1 brak filtrów +
  walidacja 400 + best-effort przy awarii bazy). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 348/348 zielone (frontend bez zmian, typecheck czysty).
- Etap 1 (dzienny trend wskaźnika porzuceń abandon rate, iteracja 60): `rest/validation.ts`
  (`abandonRateTrendQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/abandon-rate-trend-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY occurred_at::date` — szeregowy podział dzienny z wskaźnikiem abandonRate =
  abandoned/total (0 gdy w danym dniu brak rozmów); komplementuje `GET /api/v1/reports/abandon-rate`
  i `GET /api/v1/reports/daily`; best-effort — błąd zapytania zwraca pustą serię, rozmowy nietknięte,
  AGENTS.md) + `rest/abandon-rate-trend-controller.ts` (zod) +
  trasa `GET /api/v1/reports/abandon-rate-trend` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z GROUP BY day + 1 brak filtrów +
  walidacja 400 + best-effort przy awarii bazy). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 342/342 zielone (frontend bez zmian, typecheck czysty).
- Etap 1 (alerty progowe wskaźnika porzuceń abandon rate, iteracja 59): `rest/validation.ts`
  (`abandonRateAlertsQuerySchema`; `queue`/`from`/`to`/`threshold` opcjonalne) +
  `rest/abandon-rate-alerts-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues` —
  lista kolejek, których abandonRate = abandoned/total (0 gdy brak rozmów) jest równy lub
  wyższy niż `threshold`, jeśli podany; komplementuje `GET /api/v1/reports/answer-rate`,
  `GET /api/v1/reports/abandon-rate`, `GET /api/v1/reports/answer-rate-alerts`, `GET /api/v1/reports/queue-ranking`
  i podziałami daily/hourly/monthly/weekly/quarterly/yearly/day-of-week/business-hours; best-effort — błąd
  zapytania zwraca pustą listę, rozmowy nietknięte, AGENTS.md) +
  `rest/abandon-rate-alerts-controller.ts` (zod) +
  trasa `GET /api/v1/reports/abandon-rate-alerts` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 HAVING z progiem + 1 brak filtrów + 1 walidacja 400 +
  1 best-effort przy awarii bazy). Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 336/336
  zielone (frontend bez zmian, typecheck czysty).
- Etap 1 (alerty progowe wskaźnika odebrań answer rate, iteracja 58): `rest/validation.ts`
  (`answerRateAlertsQuerySchema`; `queue`/`from`/`to`/`threshold` opcjonalne) +
  `rest/answer-rate-alerts-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues` —
  lista kolejek, których answerRate = answered/total (0 gdy brak rozmów) jest poniżej
  `threshold`, jeśli podany; komplementuje `GET /api/v1/reports/answer-rate`,
  `GET /api/v1/reports/abandon-rate`, `GET /api/v1/reports/queue-ranking` i podziałami
  daily/hourly/monthly/weekly/quarterly/yearly/day-of-week/business-hours; best-effort — błąd
  zapytania zwraca pustą listę, rozmowy nietknięte, AGENTS.md) +
  `rest/answer-rate-alerts-controller.ts` (zod) +
  trasa `GET /api/v1/reports/answer-rate-alerts` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 HAVING z progiem + 1 brak filtrów + 1 walidacja 400 +
  1 best-effort przy awarii bazy). Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 330/330
  zielone (frontend bez zmian, typecheck czysty).
- Etap 1 (wskaźnik porzuceń abandon rate, iteracja 57): `rest/validation.ts`
  (`abandonRateQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/abandon-rate-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues` —
  liczniki answered/abandoned/other/total oraz abandonRate = abandoned/total, 0 gdy brak
  rozmów; komplementuje wskaźnik odebrań `GET /api/v1/reports/answer-rate` oraz per-queue
  `GET /api/v1/reports/queues`, zbiorcze `GET /api/v1/reports/summary`, `GET /api/v1/reports/daily`,
  `GET /api/v1/reports/hourly`, `GET /api/v1/reports/monthly`, `GET /api/v1/reports/weekly`,
  `GET /api/v1/reports/quarterly`, `GET /api/v1/reports/yearly`, `GET /api/v1/reports/day-of-week`,
  `GET /api/v1/reports/business-hours` i `GET /api/v1/reports/queue-ranking`; best-effort — błąd zapytania
  zwraca zerowe liczniki, rozmowy nietknięte, AGENTS.md) + `rest/abandon-rate-controller.ts` (zod) +
  trasa `GET /api/v1/reports/abandon-rate` w `RestServer`/`Application`. 5 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy
  awarii bazy). Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 324/324 zielone (frontend
  bez zmian, typecheck czysty).
- Etap 1 (wskaźnik odebrań answer rate, iteracja 56): `rest/validation.ts`
  (`answerRateQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/answer-rate-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues` —
  liczniki answered/abandoned/other/total oraz answerRate = answered/total, 0 gdy brak
  rozmów; komplementuje per-queue `GET /api/v1/reports/queues`, zbiorcze `GET /api/v1/reports/summary`,
  `GET /api/v1/reports/daily`, `GET /api/v1/reports/hourly`, `GET /api/v1/reports/monthly`,
  `GET /api/v1/reports/weekly`, `GET /api/v1/reports/quarterly`, `GET /api/v1/reports/yearly`,
  `GET /api/v1/reports/day-of-week`, `GET /api/v1/reports/business-hours` i
  `GET /api/v1/reports/queue-ranking`; best-effort — błąd zapytania zwraca zerowe liczniki, rozmowy
  nietknięte, AGENTS.md) + `rest/answer-rate-controller.ts` (zod) + trasa
  `GET /api/v1/reports/answer-rate` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 319/319 zielone (frontend bez zmian,
  typecheck czysty).
- Etap 1 (ranking kolejek wg statystyki raportów, iteracja 55): `rest/validation.ts`
  (`queueRankingQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/queue-ranking-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `ORDER BY answered DESC, q.name` — posortowany wg liczbie odebranych per kolejka
  z licznikami answered/abandoned/other/total i wskaźnikiem answerRate = answered/total;
  komplementuje per-queue `GET /api/v1/reports/queues`, zbiorcze `GET /api/v1/reports/summary`,
  `GET /api/v1/reports/daily`, `GET /api/v1/reports/hourly`, `GET /api/v1/reports/monthly`,
  `GET /api/v1/reports/weekly`, `GET /api/v1/reports/quarterly`, `GET /api/v1/reports/yearly`,
  `GET /api/v1/reports/day-of-week` i `GET /api/v1/reports/business-hours`;
  best-effort — błąd zapytania zwraca pustą listę, rozmowy nietknięte, AGENTS.md) +
  `rest/queue-ranking-controller.ts` (zod) + trasa
  `GET /api/v1/reports/queue-ranking` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 314/314 zielone (frontend bez zmian,
  typecheck czysty). Drzewo raportów kompletne: per-queue → summary → daily → hourly → monthly →
  weekly → quarterly → yearly → day-of-week → business-hours → queue-ranking.
- Etap 1 (podział statystyki raportów według godzin pracy biura, iteracja 54): `rest/validation.ts`
  (`businessHoursReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/business-hours-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY CASE WHEN EXTRACT(ISODOW ... ) <= 5 AND EXTRACT(HOUR ...) BETWEEN 8 AND 17` —
  podział po koszykach "business" (pon.–pt., 08:00–17:59) i "outside" z licznikami
  answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`, godzinowy
  `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly`, tygodniowy
  `GET /api/v1/reports/weekly`, kwartalny `GET /api/v1/reports/quarterly`, roczny
  `GET /api/v1/reports/yearly` i `GET /api/v1/reports/day-of-week`; best-effort — błąd zapytania
  zwraca pustą listę, rozmowy nietknięte, AGENTS.md) + `rest/business-hours-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/business-hours` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 309/309 zielone (frontend bez zmian,
  typecheck czysty). Drzewo raportów kompletne: per-queue → summary → daily → hourly → monthly →
  weekly → quarterly → yearly → day-of-week → business-hours.
- Etap 1 (podział statystyki raportów według dnia tygodnia, iteracja 53): `rest/validation.ts`
  (`dayOfWeekReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/day-of-week-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY to_char(occurred_at AT TIME ZONE 'UTC', 'Day')` — podział po dniach tygodnia Mon–Sun
  z licznikami answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`,
  godzinowy `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly`, tygodniowy
  `GET /api/v1/reports/weekly`, kwartalny `GET /api/v1/reports/quarterly` i roczny
  `GET /api/v1/reports/yearly`; best-effort — błąd zapytania zwraca pustą listę, rozmowy nietknięte,
  AGENTS.md) + `rest/day-of-week-report-controller.ts` (zod) + trasa
  `GET /api/v1/reports/day-of-week` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 304/304 zielone (frontend bez zmian,
  typecheck czysty). Drzewo raportów kompletne: per-queue → summary → daily → hourly → monthly →
  weekly → quarterly → yearly → day-of-week.
- Etap 1 (roczny podział statystyki raportów, iteracja 52): `rest/validation.ts`
  (`yearlyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/yearly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY date_trunc('year', occurred_at AT TIME ZONE 'UTC')` — podział po latach
  z licznikami answered/abandoned/other; komplementuje dzienny podział `GET /api/v1/reports/daily`,
  godzinowy `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly`, tygodniowy
  `GET /api/v1/reports/weekly` i kwartalny `GET /api/v1/reports/quarterly`; best-effort — błąd zapytania
  zwraca pustą listę, rozmowy nietknięte, AGENTS.md) + `rest/yearly-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/yearly` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 299/299 zielone (frontend bez zmian,
  typecheck czysty). Drzewo raportów kompletne: per-queue → summary → daily → hourly → monthly →
  weekly → quarterly → yearly.
- Etap 1 (kwartalny podział statystyki raportów, iteracja 51): `rest/validation.ts`
  (`quarterlyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/quarterly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY date_trunc('quarter', occurred_at AT TIME ZONE 'UTC')` — podział po kwartałach
  z licznikami answered/abandoned/other; komplementuje dzienny podział `GET /api/v1/reports/daily`,
  godzinowy `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly` i tygodniowy
  `GET /api/v1/reports/weekly`; best-effort — błąd zapytania zwraca pustą listę, rozmowy nietknięte,
  AGENTS.md) + `rest/quarterly-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/quarterly` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 294/294 zielone (frontend bez zmian,
  typecheck czysty). Drzewo raportów kompletne: per-queue → summary → daily → hourly → monthly → weekly → quarterly.
- Etap 1 (tygodniowy podział statystyki raportów, iteracja 50): `rest/validation.ts`
  (`weeklyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/weekly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY date_trunc('week', occurred_at AT TIME ZONE 'UTC')` — podział po tygodniach ISO
  z licznikami answered/abandoned/other; komplementuje dzienny podział `GET /api/v1/reports/daily`,
  godzinowy `GET /api/v1/reports/hourly` i miesięczny `GET /api/v1/reports/monthly`; best-effort —
  błąd zapytania zwraca pustą listę, rozmowy nietknięte, AGENTS.md) +
  `rest/weekly-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/weekly` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 289/289 zielone (frontend bez zmian,
  typecheck czysty).
- Etap 1 (miesięczny podział statystyki raportów, iteracja 49): `rest/validation.ts`
  (`monthlyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/monthly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY date_trunc('month', occurred_at AT TIME ZONE 'UTC')` — podział po miesiącach
  z licznikami answered/abandoned/other; komplementuje dzienny podział `GET /api/v1/reports/daily`
  i godzinowy `GET /api/v1/reports/hourly`; best-effort — błąd zapytania zwraca pustą listę,
  rozmowy nietknięte, AGENTS.md) + `rest/monthly-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/monthly` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 284/284 zielone (frontend bez zmian,
  typecheck czysty).
- Etap 1 (godzinowy podział statystyki raportów, iteracja 48): `rest/validation.ts`
  (`hourlyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/hourly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY EXTRACT(HOUR FROM occurred_at AT TIME ZONE 'UTC')` — podział po godzinach 0–23
  z licznikami answered/abandoned/other; komplementuje dzienny szereg `GET /api/v1/reports/daily`
  i zbiorczą statystykę `GET /api/v1/reports/summary`; best-effort — błąd zapytania zwraca pustą listę,
  rozmowy nietknięte, AGENTS.md) + `rest/hourly-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/hourly` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 279/279 zielone (frontend bez zmian,
  typecheck czysty).
- Etap 1 (dzienny podział statystyki raportów, iteracja 47): `rest/validation.ts`
  (`dailyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/daily-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY occurred_at::date` — szeregowy podział dzienny answered/abandoned/other;
  komplementuje zbiorczą statystykę `GET /api/v1/reports/summary` i agregację
  `GET /api/v1/reports/queues`; best-effort — błąd zapytania zwraca pustą listę, rozmowy nietknięte,
  AGENTS.md) + `rest/daily-report-controller.ts` (zod) + trasa `GET /api/v1/reports/daily` w
  `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja +
  1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 274/274 zielone (frontend bez zmian,
  typecheck czysty).
- Etap 1 (zbiorcza statystyka raportów, iteracja 46): `rest/validation.ts`
  (`reportSummaryQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/report-summary-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `COUNT(*) FILTER` per wynik — jedna zbiorcza liczba answered/abandoned/other;
  komplementuje agregację per kolejka `GET /api/v1/reports/queues`; best-effort — błąd zapytania
  zwraca zera, rozmowy nietknięte, AGENTS.md) + `rest/report-summary-controller.ts` (zod) +
  trasa `GET /api/v1/reports/summary` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 269/269 zielone (frontend bez zmian,
  typecheck czysty).
- Etap 1 (szczegółowa lista wszystkich rozmów, iteracja 45): `rest/validation.ts`
  (`callsQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/calls-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`, bez warunku
  `outcome` — wszystkie wyniki łącznie per wywołanie; komplementuje agregację `GET /api/v1/reports/queues`
  oraz listy per wynik z iteracji 42–44; best-effort — błąd zapytania zwraca pustą listę, rozmowy nietknięte,
  AGENTS.md) + `rest/calls-report-controller.ts` (zod) + trasa `GET /api/v1/reports/calls` w
  `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja +
  1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 264/264 zielone (frontend bez zmian,
  typecheck czysty).
- Etap 1 (lista szczegółowa rozmów z nieznanym wynikiem, iteracja 44): `rest/validation.ts`
  (`otherCallsQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/other-calls-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`, warunek
  `outcome = 'other'`; komplementuje agregację `GET /api/v1/reports/queues`; best-effort — błąd zapytania
  zwraca pustą listę, rozmowy nietknięte, AGENTS.md) + `rest/other-calls-controller.ts` (zod) + trasa
  `GET /api/v1/reports/other-calls` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 259/259 zielone (frontend bez zmian,
  typecheck czysty).
- Etap 1 (lista szczegółowa odebranych rozmów, iteracja 43): `rest/validation.ts`
  (`answeredCallsQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/answered-calls-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`, warunek
  `outcome = 'answered'`; komplementuje agregację `GET /api/v1/reports/queues`; best-effort — błąd zapytania
  zwraca pustą listę, rozmowy nietknięte, AGENTS.md) + `rest/answered-calls-controller.ts` (zod) + trasa
  `GET /api/v1/reports/answered-calls` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 254/254 zielone (frontend 4/4 bez zmian,
  typecheck czysty).
- Etap 1 (lista szczegółowa porzuconych rozmów, iteracja 42): `rest/validation.ts`
  (`abandonedCallsQuerySchema`; `queue`/`from`/`to` opcjonalne) +
  `rest/abandoned-calls-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`, warunek
  `outcome = 'abandoned'`; komplementuje agregację `GET /api/v1/reports/queues`; best-effort — błąd zapytania
  zwraca pustą listę, rozmowy nietknięte, AGENTS.md) + `rest/abandoned-calls-controller.ts` (zod) + trasa
  `GET /api/v1/reports/abandoned-calls` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 249/249 zielone (frontend 4/4 bez zmian,
  typecheck czysty).
- Etap 1 (podgląd niedostępnych/wstrzymanych członków kolejki, iteracja 41): `rest/validation.ts`
  (`unavailableMembersQuerySchema`; `queue` opcjonalny) + `rest/unavailable-members-query-service.ts` (tylko odczyt
  `queue_members JOIN queues`, warunek `COALESCE(m.paused, false)` — komplementuje widok `available` z
  iteracji 40; best-effort — błąd zapytania zwraca pustą listę, rozmowy nietknięte, AGENTS.md) +
  `rest/unavailable-members-controller.ts` (zod) + trasa `GET /api/v1/queues/members/unavailable` w
  `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów +
  1 walidacja 400 + 1 best-effort przy awarii bazy). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 244/244 zielone (frontend 4/4 bez zmian, typecheck czysty).
- Etap 1 (podgląd dostępnych członków kolejki, iteracja 40): `rest/validation.ts`
  (`availableMembersQuerySchema`; `queue` opcjonalny) + `rest/available-members-query-service.ts` (tylko odczyt
  `queue_members JOIN queues`, warunek `NOT COALESCE(m.paused, false)`; best-effort — błąd zapytania zwraca
  pustą listę, rozmowy nietknięte, AGENTS.md) + `rest/available-members-controller.ts` (zod) + trasa
  `GET /api/v1/queues/members/available` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 239/239 zielone (frontend 4/4).
- Etap 1 (agregacja stanu członków kolejki, iteracja 39): `rest/validation.ts`
  (`memberSummaryQuerySchema`; `queue` opcjonalny) + `rest/member-summary-query-service.ts` (tylko odczyt
  `queue_members JOIN queues`, `COUNT(*) FILTER` po `paused`; best-effort — błąd zapytania zwraca pustą
  listę, rozmowy nietknięte, AGENTS.md) + `rest/member-summary-controller.ts` (zod) + trasa
  `GET /api/v1/queues/members/summary` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy
  serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 234/234 zielone (frontend 4/4).
- Etap 1 (filtr `paused` w podglądzie stanu członków, iteracja 38): `rest/validation.ts`
  (`memberStatusQuerySchema.paused`, enum `true|false`) + `rest/member-status-query-service.ts` (warunek
  `m.paused = $n::boolean`, parametryzowany; tylko odczyt, rozmowy nietknięte, AGENTS.md) +
  `rest/member-status-controller.ts` transmituje `paused`. 2 nowe testy (SQL/parametryzacja + walidacja 400).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 229/229 zielone (frontend 4/4).
- Etap 1 (podgląd stanu członków kolejki, iteracja 37): `apps/backend/src/rest/member-status-query-service.ts` —
  tylko odczyt SELECT `queue_members JOIN queues` z opcjonalnymi filtrami `queue`/`endpoint` (SQL
  parametryzowany; nie dotyka trwających rozmów, AGENTS.md) + `rest/member-status-controller.ts`
  (zod; `queue`/`endpoint` opcjonalne; best-effort — błąd zapytania zwraca pustą listę) + trasa
  `GET /api/v1/queues/members/status` w `RestServer`/`Application`. 6 testów (1 HTTP przez prawdziwy serwer +
  3 SQL/parametryzacja + 1 walidacja 400 + 1 best-effort przy awarii bazy). Live na żywym Asterisku:
  SKIP — nie zaliczone. Łącznie 227/227 zielone (frontend 4/4).
- Struktura katalogów monorepo (apps/, packages/, infrastructure/, docs/, tests/).
- README.md, AGENTS.md.
- Inicjalizowane lokalne repo git (commit `5be2c3e`; bez push — bez zgody).
- Konfiguracja Asterisk dla Etapu 1:
  - `infrastructure/asterisk/pjsip.conf` — endpointy 101/102, transport UDP 5060, echo/direct dialplan refs.
  - `infrastructure/asterisk/extensions.conf` — 500=echo, 600=kolejka (app_queue), 101/102 direct.
  - `infrastructure/asterisk/queues.conf` — kolejka `callcenter-queue`, strategy=ringall, timeout=15.
  - `infrastructure/asterisk/Dockerfile` — build ze źródła GitHub archive 22.8.2 (obraz Docker Hub offline; źródło zwraca 200).
  - docker-compose.yml — asterisk + postgres 16 + redis 7.
- Build obrazu `centrala/asterisk:22.8.2`; kontener `cc-asterisk` działa.
- Runtime zweryfikowany: `core show version` = Asterisk 22.8.2; `dialplan show` wymienia trasy 500/600/101/102; res_queue załadowany.
- Test echo 500 (originate + Echo): kanały Local/500 w stanie Up w Echo().
- Test SIP end-to-end (sipp jako UAC do 500 i 600): INVITE → 180 → 183 → 200 → ACK → BYE → 200.
- Etap 2 (klient AMI): parser ramek, klient TCP z reconnectem, idempotentny store (UNIQUE event_name+unique_id),
  migracja `001_asterisk_events.sql`; 8/8 testów; login AMI zweryfikowany przez `docker exec` (Authentication accepted).
- Etap 2 (REST events): GET /api/v1/events z filtrami event/channel/from/to/limit; 12 testów (w tym HTTP przez fetch).
- Etap 2 (REST queues, iteracja 6): GET /api/v1/queues —
  `queues-query-service.ts` (SQL: filtr `q.name ILIKE`, `q.strategy =`),
  `queues-controller.ts` (transport-only), routing w `server.ts`;
  migracja `002_queues_config.sql` (tabele `queues`, `queue_members`) zaaplikowana do PG;
  weryfikacja ręczna: INSERT `callcenter-queue` + SELECT zwraca poprawny wiersz (member_count=0).
  3 testy jednostkowe (1 przez prawdziwy serwer HTTP z fetch), 2 przez kontroler z fake pool.
- Etap 2 (REST reports, iteracja 7): GET /api/v1/reports/queues —
  `reports-query-service.ts` (agregacja answered/abandoned/other przez COUNT FILTER, filtry queue/from/to/outcome),
  `reports-controller.ts` (transport-only), routing w `server.ts`;
  migracja `003_queue_call_reports.sql` zaaplikowana do PG; weryfikacja ręczna: INSERT 3 wierszy + SELECT zwraca
  poprawne agregaty (answered=1, abandoned=1, other=1, total=3). 4 testy (1 przez prawdziwy serwer HTTP z fetch).
- Etap 2 (Socket.IO, iteracja 8): stan połączeń w czasie rzeczywistym — `src/realtime/`
  (`call-state.ts` — czysta normalizacja zdarzeń AMI do kontraktu `CallStateEvent`,
  `realtime-service.ts` — pub/sub z odkupowaniem subskrypcji, `socket-io-gateway.ts` — transport tylko).
  4 testy (1 przez prawdziwy serwer Socket.IO na localhost z socket.io-client).
  Migracja 001 naprawiona (inline UNIQUE z wyrażeniem → CREATE UNIQUE INDEX) i zaaplikowana do działającej bazy.
  End-to-end z żywym AMI: SKIP (sieć sandboxa blokuje 5038) — nie zaliczone.
- Etap 3 (kompozycja, iteracja 10): `apps/backend/src/app/` — Application spina potok zdarzeń
  AmiClient → (idempotentny zapis PG) → RealtimeService → Socket.IO `call-state` → panel agenta.
  Jeden serwer HTTP serwuje `/` (panel), `/api/v1/*` (REST) i `/socket.io/socket.io.js` (bundle);
  wyjątki zapisu/renderu gaszone, więc awaria bazy/frontend nie przerywa rozmów. 2 testy integracyjne.
- Etap 4 (raporty kolejek, iteracja 11): `src/reports/` — `queue-report-deriver.ts` (czysta klasyfikacja DialEnd →
  answered/abandoned/other) i `queue-report-writer.ts` (idempotentny INSERT do `queue_call_reports`,
  ON CONFLICT DO NOTHING na kluczu queue_id+source_unique_id). Wpięte w potok zdarzeń `application.ts`.
  Migracja `004_queue_call_reports_source.sql` zaaplikowana do PG. Weryfikacja end-to-end na prawdziwym PG:
  3 symulowane DialEnd → poprawne agregaty, powtórka → duplicate. 10 testów jednostkowych (7 deriver + 3 writer).

- Etap 4 (job-worker, iteracja 12): `apps/job-worker` — osobny proces konsumujący `asterisk_events`:
  `event-reader.ts` (odczyt id > watermark), `queue-event-classifier.ts` (czysta klasyfikacja DialEnd → payload),
  `crm-webhook-dispatcher.ts` (best-effort POST do CRM; błąd gaszony — AGENTS.md),
  `queue-adapter.ts` (enqueue do kolejki BullMQ `queue-events`, bez wyjątku), `pipeline.ts` (potok z watermarkiem),
  `main.ts` (pętla poll + SIGINT/SIGTERM). 19 testów jednostkowych (fake pool/queue/HTTP), wszystkie zielone.
  Weryfikacja end-to-end na żywej infra (PG + Redis + serwer przechwytujący webhooki): DialEnd → webhook HTTP 204 + job w Redis `bull:queue-events`.
  End-to-end z żywym AMI (Asterisk): SKIP (sieć sandboxa blokuje 5038) — nie zaliczone.

- Etap 5 (monitoring, iteracja 13): `apps/backend/src/monitoring/metrics-registry.ts` — czysty rejestr metryk
  (rejestracja + accumulators + render w formacie ekspozycji Prometheus, etykiety sortowane, brak I/O).
  `Application` wystawia `GET /metrics` (text/plain; version=0.0.4) i zwiększa liczniki w potoku zdarzeń:
  `asterisk_events_received_total{event}`, `asterisk_events_saved_total{event}`, `queue_reports_derived_total{outcome}`.
  7 testów (6 jednostkowych rejestru + 1 integracyjny HTTP), wszystkie zielone (łącznie 42/42).

- Etap 5 (panel kierownika, iteracja 14): `apps/backend/src/app/supervisor-panel.ts` — czysty render HTML
  (tabela `#queue-stats` z kolumnami Odebrane/Porzucone/Inne/Razem, escapowanie nazw kolejek);
  trasa `GET /supervisor` w Application agreguje answered/abandoned/other per kolejka z `queue_call_reports`,
  wyjątek gaszony (degradacja zgodna z AGENTS.md). 4 testy jednostkowe + 1 integracyjny HTTP, wszystkie zielone
  (łącznie 47/47). Weryfikacja end-to-end na prawdziwym PG: GET /supervisor → 200 + nazwa kolejki w HTML.
  Grafana/Loki: pending (konfiguracja kontenerów).

- Etap 1 (3-way conference, iteracja 27): `apps/backend/src/calls/conference-message.ts` — czysty builder
  akcji AMI `Redirect` do kontekstu `conference` (kanał + druga noga jako `Exten`; standardowy wzorzec Asterisk,
  bo AMI nie ma akcji `Conference`) + `conference-service.ts` (`ConferenceService.joinConference`,
  best-effort — wyjątek gaszony, AGENTS.md) + `rest/conference-controller.ts` (zod; `channel` i `target` wymagane)
  + trasa `POST /api/v1/calls/conference` w `RestServer`/`Application`; kontekst dialplanu `[conference]`
  w `extensions.conf` (`Answer()` + `ConfBridge(${EXTEN})`). 8 testów (2 budowniczy + 2 serwis + 3 HTTP przez
  kontroler + 1 e2e przez fake AMI TCP na localhost). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 173/173 zielone (frontend 4/4).

- Etap 1 (opuszczanie konference — unconference, iteracja 28): `apps/backend/src/calls/unconference-message.ts` —
  czysty builder akcji AMI `Redirect` do kontekstu `unconference` (kanał + opcjonalny `Exten` = cel po opuszczeniu;
  standardowy wzorzec Asterisk, bo AMI nie ma akcji `ConferenceLeave`; Redirect przerywa ConfBridge) +
  `unconference-service.ts` (`UnconferenceService.leaveConference`, best-effort — wyjątek gaszony, AGENTS.md) +
  `rest/unconference-controller.ts` (zod; `channel` wymagane, `target` opcjonalny) +
  trasa `POST /api/v1/calls/unconference` w `RestServer`/`Application`; kontekst dialplanu `[unconference]`
  w `extensions.conf` (`Answer()` + `Hangup()`). 9 testów (3 budowniczy + 2 serwis + 3 HTTP przez
  kontroler + 1 e2e przez fake AMI TCP na localhost). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 182/182 zielone (frontend 4/4).

- Etap 1 (podgląd członków kolejki, iteracja 29): `apps/backend/src/rest/queue-members-query-service.ts` — czyste
  zapytanie SELECT do `queue_members` JOIN `queues` (tylko odczyt — nie dotyka trwających rozmów, AGENTS.md) +
  `rest/queue-members-controller.ts` (zod; filtr `queue` + `limit`) + trasa `GET /api/v1/queues/members`
  w `RestServer`/`Application`. 3 testy (1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 185/185 zielone (frontend 4/4).

- Etap 1 (dodawanie członka kolejki, iteracja 30): `apps/backend/src/queues/add-queue-member-service.ts` — weryfikacja
  istnienia kolejki w `queues` + INSERT do `queue_members` (best-effort — błąd zapisu gaszony; insert
  dotyczy wyłącznie przyszłych rozmów, AGENTS.md) + `rest/add-queue-member-controller.ts` (zod; `queue`
  i `endpoint` wymagane) + trasa `POST /api/v1/queues/members` w `RestServer`/`Application`.
  6 testów (3 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 191/191 zielone (frontend 4/4).

- Etap 1 (usuwanie członka kolejki, iteracja 31): `apps/backend/src/queues/remove-queue-member-service.ts` —
  weryfikacja istnienia kolejki w `queues` + DELETE z `queue_members` (best-effort — błąd zapisu
  gaszony; dotyczy wyłącznie przyszłych rozmów, AGENTS.md) + `rest/remove-queue-member-controller.ts`
  (zod; `queue` i `endpoint` wymagane) + trasa `POST /api/v1/queues/members/remove` w `RestServer`/`Application`.
  7 testów (4 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 198/198 zielone (frontend 4/4).

- Etap 1 (tworzenie kolejki, iteracja 32): `apps/backend/src/queues/create-queue-service.ts` — weryfikacja czy
  kolejka istnieje w `queues` + INSERT (best-effort — błąd zapisu gaszony; dotyczy wyłącznie przyszłych
  rozmów, AGENTS.md) + `rest/create-queue-controller.ts` (zod; `name` wymagane, `strategy` opcjonalne) +
  trasa `POST /api/v1/queues` w `RestServer`/`Application`. 6 testów (3 serwisu + 1 HTTP przez prawdziwy serwer
  + 2 walidacyjne przez kontroler). Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 204/204 zielone (frontend 4/4).

- Etap 1 (usuwanie kolejki, iteracja 33): `apps/backend/src/queues/delete-queue-service.ts` — weryfikacja istnienia
  kolejki w `queues` + DELETE z `queue_members`, `queue_call_reports` i `queues` (FK-safe; best-effort — błąd
  zapisu gaszony; dotyczy wyłącznie przyszłych rozmów, AGENTS.md) +
  `rest/delete-queue-controller.ts` (zod; `name` wymagane) + trasa `POST /api/v1/queues/delete` w
  `RestServer`/`Application`. 6 testów (3 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez
  kontroler). Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 210/210 zielone (frontend 4/4).

- Etap 1 (paginacja członków kolejki, iteracja 34): `apps/backend/src/rest/validation.ts` — `queueMembersQuerySchema`
  z `offset` (int >= 0, domyślnie 0) + `apps/backend/src/rest/queue-members-query-service.ts` (buduje
  `LIMIT $x OFFSET $y` — parametryzowane; tylko odczyt, rozmowy nietknięte, AGENTS.md) +
  `queue-members-controller.ts` transmituje `offset`. 2 nowe testy (1 SQL/parametryzacja + 1 walidacja 400).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 212/212 zielone (frontend 4/4).

- Etap 1 (opcjonalny flag `paused` przy dodawaniu członka, iteracja 35): `rest/add-queue-member-controller.ts`
  (zod; `paused` opcjonalny) + `queues/add-queue-member-service.ts` (INSERT kolumny `paused`, domyślnie false;
  best-effort — dotyczy wyłącznie przyszłych rozmów, AGENTS.md). 1 nowy test serwisu (flaga `paused:true`
  w parametrach INSERT); istniejący test INSERT zaktualizowany o kolumnę `paused`.
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 213/213 zielone (frontend 4/4).

- Etap 1 (wstrzymanie/wznowienie pojedynczego członka, iteracja 36): `queues/pause-queue-member-service.ts` —
  weryfikacja istnienia kolejki w `queues` + UPDATE `queue_members.paused` (best-effort — błąd zapisu
  gaszony; dotyczy wyłącznie przyszłych rozmów, AGENTS.md) + `rest/pause-queue-member-controller.ts`
  (zod; `queue`, `endpoint` i `paused` wymagane) + trasa `POST /api/v1/queues/members/pause` w
  `RestServer`/`Application`. 8 testów (5 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez
  kontroler). Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 221/221 zielone (frontend 4/4).

- Etap 1 (transfer rozmowy, iteracja 26): `apps/backend/src/calls/transfer-message.ts` — czysty builder
  akcji AMI `Redirect` do kontekstu `transfer` (standardowy wzorzec Asterisk, bo AMI nie ma akcji `Transfer`)
  + `transfer-service.ts` (`TransferService.transfer`, best-effort — wyjątek gaszony, AGENTS.md)
  + `rest/transfer-controller.ts` (zod; `channel` i `target` wymagane) + trasa `POST /api/v1/calls/transfer`
  w `RestServer`/`Application`; kontekst dialplanu `[transfer]` w `extensions.conf` (`Answer()` + `Dial(PJSIP/${EXTEN})`).
  8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 165/165 zielone (frontend 4/4).

- Etap 1 (kończenie aktywnej rozmowy — hangup, iteracja 25): `apps/backend/src/calls/hangup-message.ts` — czysty builder
  akcji AMI `Redirect` do kontekstu `hangup` (ekstensja `s`; standardowy wzorzec Asterisk, bo AMI nie ma akcji `Hangup`)
  + `hangup-service.ts` (`HangupService.hangup`, best-effort — wyjątek gaszony, AGENTS.md)
  + `rest/hangup-controller.ts` (zod; `channel` wymagane) + trasa `POST /api/v1/calls/hangup`
  w `RestServer`/`Application`; kontekst dialplanu `[hangup]` w `extensions.conf` (`Hangup()` na exten `s`).
  8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 157/157 zielone (frontend 4/4).

- Etap 1 (podgląd aktywnych rozmów, iteracja 24): `apps/backend/src/rest/active-calls-query-service.ts` —
  czyste zapytanie SQL do `asterisk_events` (aktywna rozmowa = DialStart/DialBegin bez DialEnd/DialHangup) +
  `rest/active-calls-controller.ts` (zod; filtr kanału + limit) + trasa `GET /api/v1/calls/active`
  w `RestServer`/`Application`. Tylko odczyt (brak akcji sterujących) — rozmowy niedotknięte (AGENTS.md).
  6 testów (2 serwisu + 3 HTTP przez kontroler + 1 przez Application bez bazy — pusta lista, nie błąd).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 149/149 zielone (frontend 4/4).

- Etap 1 (wstrzymanie/wznowienie kolejki, iteracja 23): `apps/backend/src/queues/pause-queue-message.ts` — czysty builder
  akcji AMI `QueuePause` (nazwa kolejki + `Operation: pause|unpause`) + `pause-queue-service.ts`
  (`PauseQueueService.pauseQueue`, best-effort — wyjątek gaszony, AGENTS.md) +
  `rest/pause-queue-controller.ts` (zod) + trasa `POST /api/v1/queues/pause` w `RestServer`/`Application`.
  8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 143/143 zielone (frontend 4/4).

- Etap 1 (zatrzymanie nagrywania, iteracja 22): `apps/backend/src/recording/stop-recording-message.ts` — czysty builder
  akcji AMI `StopMixMonitor` (kanał + opcjonalny `File`) + `stop-recording-service.ts`
  (`StopRecordingService.stopRecording`, best-effort — wyjątek gaszony, AGENTS.md) +
  `rest/stop-recording-controller.ts` (zod; nazwa pliku ograniczona do `SAFE_FILENAME`) +
  trasa `POST /api/v1/calls/stop-record` w `RestServer`/`Application`. 8 testów (2 budowniczy + 2 serwis +
  3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 135/135 zielone (frontend 4/4).

- Etap 1 (przekierowanie rozmowy, iteracja 21): `apps/backend/src/calls/redirect-message.ts` — czysty builder
  akcji AMI `Redirect` (kanał + Exten + opcjonalny Context) + `redirect-service.ts`
  (`RedirectService.redirect`, best-effort — wyjątek gaszony, AGENTS.md) + `rest/redirect-controller.ts` (zod)
  + trasa `POST /api/v1/calls/redirect` w `RestServer`/`Application`. 8 testów (2 budowniczy + 2 serwis +
  3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 127/127 zielone (frontend 4/4).

- Etap 1 (nagrywanie rozmów, iteracja 20): `apps/backend/src/recording/recording-message.ts` — czysty builder
  akcji AMI `MixMonitor` (kanał + plik + opcjonalny strumień `Mix`) + `recording-service.ts`
  (`RecordingService.startRecording`, best-effort — wyjątek gaszony, AGENTS.md) + `rest/recording-controller.ts` (zod;
  nazwa pliku ograniczona do `SAFE_FILENAME` — ochrona przed path traversal) + trasa `POST /api/v1/calls/record`
  w `RestServer`/`Application`. 8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP
  na localhost). Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 119/119 zielone (frontend 4/4).

- Etap 1 (callback klienta, iteracja 19): `apps/backend/src/callbacks/callback-message.ts` — czysty builder
  akcji AMI `Originate` dla żądania oddzwonienia (klient -> kolejka docelowa) + `callback-service.ts`
  (`CallbackService.requestCallback`, best-effort — wyjątek gaszony, AGENTS.md) + `rest/callbacks-controller.ts` (zod)
  + trasa `POST /api/v1/callbacks/request` w `RestServer`/`Application`. 8 testów (2 budowniczy + 2 serwis +
  3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 111/111 zielone (frontend 4/4).

- Etap 1 (IVR menu, iteracja 18): `apps/backend/src/ivr/ivr-menu.ts` (czysty resolver `resolveIvrSelection`:
  ostatnia cyfra DTMF = wybór; spoza opcji -> unknown_digit; deterministyczny) + `ivr-navigation-service.ts`
  (matched -> best-effort Originate do kolejki; wyjątek gaszony — AGENTS.md) + `rest/ivr-controller.ts` (zod)
  + trasa `POST /api/v1/ivr/navigate` w RestServer/Application. 11 testów (4 budowniczy/serwis + 3 HTTP +
  1 e2e przez fake AMI TCP na localhost + walidacja JSON). Live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 103/103 zielone (frontend 4/4).

- Etap 1 (kampanie outbound / group dial, iteracja 17): `apps/backend/src/campaigns/campaign-service.ts` —
  `OutboundCampaignService.dialCampaign` dialuje każdy cel niezależnie przez `OriginateDispatcher`
  (błąd celu gaszony — best-effort per cel, AGENTS.md) + `rest/campaigns-controller.ts` (zod, max 500 celów)
  + trasa `POST /api/v1/campaigns/dial` w `RestServer`/`Application`. 7 testów (3 serwis + 3 HTTP + 1 e2e
  przez fake AMI TCP na localhost: 2 akcje Originate trafiają do fake servera). Live na prawdziwym
  Asterisku: SKIP (sieć sandboxa blokuje 5038) — nie zaliczone. Łącznie 92/92 zielone.

- Etap 5 (Grafana/Loki, iteracja 15): `apps/backend/src/monitoring/loki-payload.ts` — czysty builder payloadu Loki
  (format push API: streams z etykietami event/channel + znaczniki nanosekundowe), 4 testy (w tym przez fake
  Loki push server na localhost). `Application.pushToLoki` wysyła logi best-effort (błąd gaszony — AGENTS.md).
  Konfiguracja kontenerów w `infrastructure/monitoring/` (loki/config.yml, grafana provisioning + dashboard JSON),
  w docker-compose za profilem `monitoring` — domyślny start i potok telefony nietknięte. Runtime Grafana/Loki:
  SKIP (sandbox blokuje pull obrazów) — nie zaliczone. `docker compose config` + walidacja JSON/YAML: zielone.

- Etap 1 (rejestracja softphone'ów 101/102): `apps/backend/src/sip/` — budowniczy wiadomości SIP REGISTER
  (`sip-message.ts`, Digest RFC 7616) + `SipClient` (UDP, reconnect-friendly, timeout, wyjątki gaszone wg AGENTS.md)
  + `SoftphoneRegistrationService` + trasa `POST /api/v1/sip/register` w Application; 6 testów
  (4 wiadomości/klient + 2 przez Application z fake SIP serverem na localhost). Live na prawdziwym Asterisku:
  SKIP (sieć sandboxa blokuje 5060) — nie zaliczone.
- Etap 1 (RTP, budowniczy + parser pakietów): `apps/backend/src/rtp/rtp-packet.ts` — build→parse round-trip nagłówka
  RTP (RFC 3551: timestamp 16-bit; długość rozszerzenia w bajtach), 7 testów jednostkowych (w tym przez fake
  RTP echo server na localhost). Live end-to-end audio: SKIP (sandbox blokuje RTP) — nie zaliczone.
- Etap 1 (outbound origination, iteracja 16): `apps/backend/src/calls/` — `originate-message.ts` (czysty builder
  akcji AMI `Action: Originate` z CRLF, opcjonalny `Timeout`) + `originate-service.ts` (serwis przez port
  `AmiActionTransport`; błąd wysyłki best-effort — bez wyjątku, AGENTS.md) + `CallsController` (transport-only,
  walidacja zod) + trasa `POST /api/v1/calls/originate` w `RestServer`/`Application`. `AmiClient.sendRawAction`
  wystawia surowy port wysyłki. 9 testów (4 buildera/serwisu + 4 przez HTTP + 1 e2e przez fake AMI TCP
  na localhost: originate → `Action: Originate` z `Channel: PJSIP/101` trafia do fake servera).
  Weryfikacja na żywym Asterisku: SKIP (sandbox blokuje 5038) — nie zaliczone. Łącznie 85/85 zielone.

## W toku
- Nic — Etap 5 (monitoring + Grafana/Loki) zakończony na poziomie konfiguracji; runtime Grafana/Loki = SKIP (sandbox blokuje pull obrazów).

## Oczekujące (kolejne kroki)
- Weryfikacja end-to-end rejestracji softphone'ów i RTP na żywym Asterisku — SKIP w tym środowisku (sieć blokuje 5038/5060/RTP).
- Workers BullMQ (asynchroniczna kolejka raportów + webhooki CRM) — nie zaczęte (derivacja raportów gotowa w iteracji 11).
- Kampanie outbound na żywym Asterisku: SKIP (sandbox blokuje 5038) — kod + testy gotowe, weryfikacja live pending.

## Znane ograniczenia środowiska
- Docker Hub pull obrazów beyond-library zwraca pull access denied → Asterisk budowany ze źródła (GitHub archive).
- Sipp 3.7.2 nie zna `[auto_media_port]` w scenariuszach XML.
- Sieć sandboxa blokuje 5038 z hosta → `run-ami-integration.sh` zwraca SKIP (exit 2), nie fail.
