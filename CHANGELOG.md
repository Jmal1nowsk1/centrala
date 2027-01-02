# Changelog

## [Unreleased]
### Added
- Miesięczny trend wskaźnika porzuceń abandon rate (iteracja 63): `monthlyAbandonRateQuerySchema` (zod;
  `queue`/`from`/`to` opcjonalne) + `monthly-abandon-rate-query-service.ts` (tylko odczyt
  `queue_call_reports JOIN queues`, `GROUP BY month` — szeregowy podział miesięczny z
  wskaźnikiem abandonRate = abandoned/total (0 gdy w danym miesiącu brak rozmów);
  komplementuje `GET /api/v1/reports/monthly-answer-rate` (miesięczny szereg odebrań),
  `GET /api/v1/reports/abandon-rate-trend` (dzienny szereg) oraz `GET /api/v1/reports/monthly`
  (podział liczników); best-effort — błąd zapytania zwraca pustą serię, nie przerywa rozmów,
  AGENTS.md) + `monthly-abandon-rate-controller.ts` (zod) +
  trasa `GET /api/v1/reports/monthly-abandon-rate` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z GROUP BY month + 1 brak filtrów +
  1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 360/360 zielone; frontend bez zmian (typecheck czysty).
- Miesięczny trend wskaźnika odebrań answer rate (iteracja 62): `monthlyAnswerRateQuerySchema` (zod;
  `queue`/`from`/`to` opcjonalne) + `monthly-answer-rate-query-service.ts` (tylko odczyt
  `queue_call_reports JOIN queues`, `GROUP BY month` — szeregowy podział miesięczny z
  wskaźnikiem answerRate = answered/total (0 gdy w danym miesiącu brak rozmów);
  komplementuje `GET /api/v1/reports/answer-rate-trend` (dzienny szereg), `GET /api/v1/reports/monthly`
  (podział liczników) oraz `GET /api/v1/reports/answer-rate`; best-effort — błąd zapytania
  zwraca pustą serię, nie przerywa rozmów, AGENTS.md) + `monthly-answer-rate-controller.ts` (zod) +
  trasa `GET /api/v1/reports/monthly-answer-rate` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z GROUP BY month + 1 brak filtrów +
  1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 354/354 zielone; frontend bez zmian (typecheck czysty).
### Added
- Dzienny trend wskaźnika odebrań answer rate (iteracja 61): `answerRateTrendQuerySchema` (zod;
  `queue`/`from`/`to` opcjonalne) + `answer-rate-trend-query-service.ts` (tylko odczyt
  `queue_call_reports JOIN queues`, `GROUP BY occurred_at::date` — szeregowy podział dzienny z
  wskaźnikiem answerRate = answered/total (0 gdy w danym dniu brak rozmów); komplementuje
  `GET /api/v1/reports/answer-rate` (jeden zbiorczy wskaźnik), `GET /api/v1/reports/daily`
  (podział liczników) oraz `GET /api/v1/reports/abandon-rate-trend`; best-effort — błąd zapytania
  zwraca pustą serię, nie przerywa rozmów, AGENTS.md) + `answer-rate-trend-controller.ts` (zod) +
  trasa `GET /api/v1/reports/answer-rate-trend` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z GROUP BY day + 1 brak filtrów +
  1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 348/348 zielone; frontend bez zmian (typecheck czysty).
### Added
- Dzienny trend wskaźnika porzuceń abandon rate (iteracja 60): `abandonRateTrendQuerySchema` (zod;
  `queue`/`from`/`to` opcjonalne) + `abandon-rate-trend-query-service.ts` (tylko odczyt
  `queue_call_reports JOIN queues`, `GROUP BY occurred_at::date` — szeregowy podział dzienny z
  wskaźnikiem abandonRate = abandoned/total (0 gdy w danym dniu brak rozmów);
  komplementuje `GET /api/v1/reports/abandon-rate` (jeden zbiorczy wskaźnik) i `GET /api/v1/reports/daily`
  (podział liczników answered/abandoned/other); best-effort — błąd zapytania zwraca pustą serię,
  nie przerywa rozmów, AGENTS.md) + `abandon-rate-trend-controller.ts` (zod) +
  trasa `GET /api/v1/reports/abandon-rate-trend` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z GROUP BY day + 1 brak filtrów +
  1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 342/342 zielone; frontend bez zmian (typecheck czysty).
### Added
- Alerty progowe wskaźnika porzuceń abandon rate (iteracja 59): `abandonRateAlertsQuerySchema` (zod;
  `queue`/`from`/`to`/`threshold` opcjonalne) + `abandon-rate-alerts-query-service.ts` (tylko odczyt
  `queue_call_reports JOIN queues` — lista kolejek, których abandonRate (abandoned/total, 0 gdy brak
  rozmów) jest równy lub wyższy niż `threshold`, malejąco wg wskaźnika; komplementuje `GET /api/v1/reports/answer-rate`,
  `GET /api/v1/reports/abandon-rate`, `GET /api/v1/reports/answer-rate-alerts`, `GET /api/v1/reports/queue-ranking`
  i podziałami daily/hourly/monthly/weekly/quarterly/yearly/day-of-week/business-hours; best-effort — błąd
  zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
  `abandon-rate-alerts-controller.ts` (zod) +
  trasa `GET /api/v1/reports/abandon-rate-alerts` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 HAVING z progiem + 1 brak filtrów + 1 walidacja 400 +
  1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 336/336
  zielone; frontend bez zmian (typecheck czysty).
### Added
- Alerty progowe wskaźnika odebrań answer rate (iteracja 58): `answerRateAlertsQuerySchema` (zod;
  `queue`/`from`/`to`/`threshold` opcjonalne) + `answer-rate-alerts-query-service.ts` (tylko odczyt
  `queue_call_reports JOIN queues` — lista kolejek, których answerRate (answered/total, 0 gdy brak
  rozmów) jest poniżej `threshold`, jeśli podany; komplementuje `GET /api/v1/reports/answer-rate`,
  `GET /api/v1/reports/abandon-rate`, `GET /api/v1/reports/queue-ranking` i podziałami
  daily/hourly/monthly/weekly/quarterly/yearly/day-of-week/business-hours; best-effort — błąd
  zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
  `answer-rate-alerts-controller.ts` (zod) +
  trasa `GET /api/v1/reports/answer-rate-alerts` w `RestServer`/`Application`. 6 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 HAVING z progiem + 1 brak filtrów + 1 walidacja 400 +
  1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 330/330
  zielone; frontend bez zmian (typecheck czysty).
### Added
- Wskaźnik porzuceń abandon rate (iteracja 57): `abandonRateQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `abandon-rate-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues` —
  liczniki answered/abandoned/other/total oraz abandonRate = abandoned/total, 0 gdy brak
  rozmów; komplementuje wskaźnik odebrań `GET /api/v1/reports/answer-rate` oraz per-queue
  `GET /api/v1/reports/queues`, zbiorcze `GET /api/v1/reports/summary`, `GET /api/v1/reports/daily`,
  `GET /api/v1/reports/hourly`, `GET /api/v1/reports/monthly`, `GET /api/v1/reports/weekly`,
  `GET /api/v1/reports/quarterly`, `GET /api/v1/reports/yearly`, `GET /api/v1/reports/day-of-week`,
  `GET /api/v1/reports/business-hours` i `GET /api/v1/reports/queue-ranking`; best-effort — błąd zapytania
  zwraca zerowe liczniki, nie przerywa rozmów, AGENTS.md) + `abandon-rate-controller.ts` (zod) +
  trasa `GET /api/v1/reports/abandon-rate` w `RestServer`/`Application`. 5 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy
  awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 324/324 zielone; frontend
  bez zmian (typecheck czysty).
### Added
- Wskaźnik odebrań answer rate (iteracja 56): `answerRateQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `answer-rate-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues` —
  liczniki answered/abandoned/other/total oraz answerRate = answered/total, 0 gdy brak
  rozmów; komplementuje per-queue `GET /api/v1/reports/queues`, zbiorcze `GET /api/v1/reports/summary`,
  `GET /api/v1/reports/daily`, `GET /api/v1/reports/hourly`, `GET /api/v1/reports/monthly`,
  `GET /api/v1/reports/weekly`, `GET /api/v1/reports/quarterly`, `GET /api/v1/reports/yearly`,
  `GET /api/v1/reports/day-of-week`, `GET /api/v1/reports/business-hours` i
  `GET /api/v1/reports/queue-ranking`; best-effort — błąd zapytania zwraca zerowe liczniki, nie przerywa
  rozmów, AGENTS.md) + `answer-rate-controller.ts` (zod) +
  trasa `GET /api/v1/reports/answer-rate` w `RestServer`/`Application`. 5 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy
  awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 319/319 zielone; frontend
  bez zmian (typecheck czysty).
### Added
- Ranking kolejek wg statystyki raportów (iteracja 55): `queueRankingQuerySchema` (zod;
  `queue`/`from`/`to` opcjonalne) + `queue-ranking-query-service.ts` (tylko odczyt
  `queue_call_reports JOIN queues`, `ORDER BY answered DESC, q.name` — posortowany wg liczbie
  odebranych per kolejka z licznikami answered/abandoned/other/total i wskaźnikiem
  answerRate = answered/total; komplementuje per-queue `GET /api/v1/reports/queues`, zbiorcze
  `GET /api/v1/reports/summary`, `GET /api/v1/reports/daily`, `GET /api/v1/reports/hourly`,
  `GET /api/v1/reports/monthly`, `GET /api/v1/reports/weekly`, `GET /api/v1/reports/quarterly`,
  `GET /api/v1/reports/yearly`, `GET /api/v1/reports/day-of-week` i
  `GET /api/v1/reports/business-hours`; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
  rozmów, AGENTS.md) + `queue-ranking-controller.ts` (zod) +
  trasa `GET /api/v1/reports/queue-ranking` w `RestServer`/`Application`. 5 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy
  awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 314/314 zielone; frontend
  bez zmian (typecheck czysty). Drzewo raportów kompletne: per-queue → summary → daily →
  hourly → monthly → weekly → quarterly → yearly → day-of-week → business-hours → queue-ranking.
### Added
- Podział statystyki raportów według godzin pracy biura (iteracja 54): `businessHoursReportQuerySchema` (zod;
  `queue`/`from`/`to` opcjonalne) + `business-hours-report-query-service.ts` (tylko odczyt
  `queue_call_reports JOIN queues`, `GROUP BY CASE WHEN EXTRACT(ISODOW ...) <= 5 AND
  EXTRACT(HOUR ...) BETWEEN 8 AND 17` — podział po koszykach "business" (pon.–pt., 08:00–17:59) i
  "outside" z licznikami answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`,
  godzinowy `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly`, tygodniowy
  `GET /api/v1/reports/weekly`, kwartalny `GET /api/v1/reports/quarterly`, roczny
  `GET /api/v1/reports/yearly` i `GET /api/v1/reports/day-of-week`; best-effort — błąd zapytania
  zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `business-hours-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/business-hours` w `RestServer`/`Application`. 5 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy
  awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 309/309 zielone; frontend
  bez zmian (typecheck czysty). Drzewo raportów kompletne: per-queue → summary → daily →
  hourly → monthly → weekly → quarterly → yearly → day-of-week → business-hours.
- Podział statystyki raportów według dnia tygodnia (iteracja 53): `dayOfWeekReportQuerySchema` (zod;
  `queue`/`from`/`to` opcjonalne) + `day-of-week-report-query-service.ts` (tylko odczyt
  `queue_call_reports JOIN queues`, `GROUP BY to_char(occurred_at AT TIME ZONE 'UTC', 'Day')` —
  podział po dniach tygodnia Mon–Sun z licznikami answered/abandoned/other; komplementuje
  dzienny `GET /api/v1/reports/daily`, godzinowy `GET /api/v1/reports/hourly`, miesięczny
  `GET /api/v1/reports/monthly`, tygodniowy `GET /api/v1/reports/weekly`, kwartalny
  `GET /api/v1/reports/quarterly` i roczny `GET /api/v1/reports/yearly`; best-effort — błąd zapytania
  zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `day-of-week-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/day-of-week` w `RestServer`/`Application`. 5 testów (1 HTTP przez
  prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy
  awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 304/304 zielone; frontend
  bez zmian (typecheck czysty). Drzewo raportów kompletne: per-queue → summary → daily →
  hourly → monthly → weekly → quarterly → yearly → day-of-week.
- Roczny podział statystyki raportów (iteracja 52): `yearlyReportQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `yearly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY date_trunc('year', occurred_at AT TIME ZONE 'UTC')` — podział po latach z licznikami
  answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`, godzinowy
  `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly`, tygodniowy
  `GET /api/v1/reports/weekly` i kwartalny `GET /api/v1/reports/quarterly`; best-effort — błąd zapytania
  zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `yearly-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/yearly` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy
  serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii
  bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 299/299 zielone; frontend bez
  zmian (typecheck czysty). Drzewo raportów kompletne: per-queue → summary → daily → hourly →
  monthly → weekly → quarterly → yearly.
- Kwartalny podział statystyki raportów (iteracja 51): `quarterlyReportQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `quarterly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY date_trunc('quarter', occurred_at AT TIME ZONE 'UTC')` — podział po kwartałach z licznikami
  answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`, godzinowy
  `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly` i tygodniowy
  `GET /api/v1/reports/weekly`; best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów,
  AGENTS.md) + `quarterly-report-controller.ts` (zod) + trasa `GET /api/v1/reports/quarterly` w
  `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja +
  1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku:
  SKIP — nie zaliczone. Łącznie 294/294 zielone; frontend bez zmian (typecheck czysty).
  Drzewo raportów kompletne: per-queue → summary → daily → hourly → monthly → weekly → quarterly.
- Tygodniowy podział statystyki raportów (iteracja 50): `weeklyReportQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `weekly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY date_trunc('week', occurred_at AT TIME ZONE 'UTC')` — podział po tygodniach ISO z licznikami
  answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`, godzinowy
  `GET /api/v1/reports/hourly` i miesięczny `GET /api/v1/reports/monthly`; best-effort — błąd zapytania
  zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `weekly-report-controller.ts` (zod) +
  trasa `GET /api/v1/reports/weekly` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 289/289 zielone; frontend bez zmian
  (typecheck czysty).
- Miesięczny podział statystyki raportów (iteracja 49): `monthlyReportQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `monthly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY date_trunc('month', occurred_at AT TIME ZONE 'UTC')` — podział po miesiącach z licznikami
  answered/abandoned/other; komplementuje dzienny podział `GET /api/v1/reports/daily` i godzinowy
  `GET /api/v1/reports/hourly`; best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów,
  AGENTS.md) + `monthly-report-controller.ts` (zod) + trasa `GET /api/v1/reports/monthly` w
  `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja +
  1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku:
  SKIP — nie zaliczone. Łącznie 284/284 zielone; frontend bez zmian (typecheck czysty).
- Godzinowy podział statystyki raportów (iteracja 48): `hourlyReportQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `hourly-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY EXTRACT(HOUR FROM occurred_at AT TIME ZONE 'UTC')` — podział po godzinach 0–23 z licznikami
  answered/abandoned/other; komplementuje dzienny szereg `GET /api/v1/reports/daily` i zbiorczą
  statystykę `GET /api/v1/reports/summary`; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
  rozmów, AGENTS.md) + `hourly-report-controller.ts` (zod) + trasa `GET /api/v1/reports/hourly` w
  `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja +
  1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku:
  SKIP — nie zaliczone. Łącznie 279/279 zielone; frontend bez zmian (typecheck czysty).
- Dzienny podział statystyki raportów (iteracja 47): `dailyReportQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `daily-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `GROUP BY occurred_at::date` — szeregowy podział dzienny `answered/abandoned/other`; komplementuje
  zbiorczą statystykę `GET /api/v1/reports/summary` i agregację `GET /api/v1/reports/queues`;
  best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
  `daily-report-controller.ts` (zod) + trasa `GET /api/v1/reports/daily` w `RestServer`/`Application`.
  5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 +
  1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 274/274 zielone; frontend bez zmian (typecheck czysty).
- Zbiorcza statystyka raportów (iteracja 46): `reportSummaryQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `report-summary-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`,
  `COUNT(*) FILTER` per wynik — jedna zbiorcza liczba answered/abandoned/other; komplementuje
  agregację per kolejka `GET /api/v1/reports/queues`; best-effort — błąd zapytania zwraca zera, nie przerywa
  rozmów, AGENTS.md) + `report-summary-controller.ts` (zod) + trasa `GET /api/v1/reports/summary` w
  `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja +
  1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku:
  SKIP — nie zaliczone. Łącznie 269/269 zielone; frontend bez zmian (typecheck czysty).
- Szczegółowa lista wszystkich rozmów (iteracja 45): `callsQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `calls-report-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`, bez warunku
  `outcome` — wszystkie wyniki łącznie per wywołanie; komplementuje agregację `GET /api/v1/reports/queues`
  oraz listy per wynik z iteracji 42–44; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
  rozmów, AGENTS.md) + `calls-report-controller.ts` (zod) + trasa `GET /api/v1/reports/calls` w
  `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja +
  1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku:
  SKIP — nie zaliczone. Łącznie 264/264 zielone; frontend bez zmian (typecheck czysty).
- Lista szczegółowa rozmów z nieznanym wynikiem (iteracja 44): `otherCallsQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `other-calls-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`, warunek
  `outcome = 'other'`; komplementuje agregację `GET /api/v1/reports/queues`; best-effort — błąd zapytania
  zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `other-calls-controller.ts` (zod) + trasa
  `GET /api/v1/reports/other-calls` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym
  Asterisku: SKIP — nie zaliczone. Łącznie 259/259 zielone; frontend bez zmian (typecheck czysty).
- Lista szczegółowa odebranych rozmów (iteracja 43): `answeredCallsQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `answered-calls-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`, warunek
  `outcome = 'answered'`; komplementuje agregację `GET /api/v1/reports/queues`; best-effort — błąd zapytania
  zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `answered-calls-controller.ts` (zod) + trasa
  `GET /api/v1/reports/answered-calls` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym
  Asterisku: SKIP — nie zaliczone. Łącznie 254/254 zielone; frontend 4/4 bez zmian.
- Lista szczegółowa porzuconych rozmów (iteracja 42): `abandonedCallsQuerySchema` (zod; `queue`/`from`/`to`
  opcjonalne) + `abandoned-calls-query-service.ts` (tylko odczyt `queue_call_reports JOIN queues`, warunek
  `outcome = 'abandoned'`; komplementuje agregację `GET /api/v1/reports/queues`; best-effort — błąd zapytania
  zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `abandoned-calls-controller.ts` (zod) + trasa
  `GET /api/v1/reports/abandoned-calls` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer +
  1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym
  Asterisku: SKIP — nie zaliczone. Łącznie 249/249 zielone; frontend 4/4 bez zmian.
- Podgląd niedostępnych (wstrzymanych) członków kolejki (iteracja 41): `unavailableMembersQuerySchema` (zod;
  `queue` opcjonalny) + `unavailable-members-query-service.ts` (tylko odczyt `queue_members JOIN queues`,
  warunek `COALESCE(m.paused, false)` — komplementuje widok `available` z iteracji 40; best-effort — błąd
  zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `unavailable-members-controller.ts` (zod) +
  trasa `GET /api/v1/queues/members/unavailable` w `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy
  serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na
  żywym Asterisku: SKIP — nie zaliczone. Łącznie 244/244 zielone; frontend 4/4 bez zmian.
- Podgląd dostępnych (niepauzowanych) członków kolejki (iteracja 40): `availableMembersQuerySchema` (zod;
  `queue` opcjonalny) + `available-members-query-service.ts` (tylko odczyt `queue_members JOIN queues`,
  warunek `NOT COALESCE(m.paused, false)`; best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów,
  AGENTS.md) + `available-members-controller.ts` (zod) + trasa `GET /api/v1/queues/members/available` w
  `RestServer`/`Application`. 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów +
  1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 239/239 zielone; frontend 4/4 bez zmian.
- Agregacja stanu członków kolejki (iteracja 39): `memberSummaryQuerySchema` (zod; `queue` opcjonalny) +
  `member-summary-query-service.ts` (tylko odczyt `queue_members JOIN queues`, `COUNT(*) FILTER` po `paused`;
  best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
  `member-summary-controller.ts` (zod) + trasa `GET /api/v1/queues/members/summary` w `RestServer`/`Application`.
  5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + 1 walidacja 400 +
  1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 234/234 zielone;
  frontend 4/4 bez zmian.
- Filtr `paused` w podglądzie stanu członków (iteracja 38): `memberStatusQuerySchema` (zod; `paused` enum `true|false`,
  opcjonalny) + `member-status-query-service.ts` (warunek `m.paused = $n::boolean`, parametryzowany; tylko odczyt —
  nie dotyka trwających rozmów, AGENTS.md) + `member-status-controller.ts` transmituje `paused` z query string;
  trasa `GET /api/v1/queues/members/status` obsługuje filtr. 2 nowe testy (1 SQL/parametryzacja + 1 walidacja 400);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 229/229 zielone; frontend 4/4 bez zmian.
- Podgląd stanu członków kolejki (iteracja 37): `apps/backend/src/rest/member-status-query-service.ts` —
  czysty odczyt `queue_members JOIN queues` (filtry `queue`/`endpoint`, SQL parametryzowany; tylko SELECT —
  nie dotyka trwających rozmów, AGENTS.md) + `rest/member-status-controller.ts` (zod; `queue`/`endpoint` opcjonalne;
  best-effort — błąd zapytania zwraca pustą listę) + trasa `GET /api/v1/queues/members/status` w
  `RestServer`/`Application`. 6 testów (1 HTTP przez prawdziwy serwer + 3 SQL/parametryzacja + 1 walidacja 400 +
  1 best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 227/227 zielone;
  frontend 4/4 bez zmian.
- Wstrzymanie/wznowienie pojedynczego członka kolejki (iteracja 36): `apps/backend/src/queues/pause-queue-member-service.ts` —
  weryfikacja istnienia kolejki w `queues` + `UPDATE queue_members SET paused` (best-effort — błąd zapisu
  gaszony; dotyczy wyłącznie przyszłych rozmów, AGENTS.md) + `rest/pause-queue-member-controller.ts`
  (zod; `queue`, `endpoint` i `paused` wymagane) + trasa `POST /api/v1/queues/members/pause`
  w `RestServer`/`Application`. 8 testów (5 serwisu + 1 HTTP przez prawdziwy serwer HTTP + 2 walidacyjne przez
  kontroler); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 221/221 zielone; frontend 4/4 bez zmian.
- Opcjonalny flag `paused` przy dodawaniu członka kolejki (iteracja 35): `addQueueMemberBodySchema` (zod;
  `paused` opcjonalny) + `AddQueueMemberInput.paused` + INSERT z kolumną `paused` (domyślnie false) —
  wyłącznie przyszłe rozmowy, best-effort (AGENTS.md). 1 nowy test serwisu; istniejący test INSERT
  zaktualizowany o kolumnę `paused`. Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 213/213 zielone;
  frontend 4/4 bez zmian.
- Paginacja członków kolejki `offset` (iteracja 34): `GET /api/v1/queues/members?offset=N` — `queueMembersQuerySchema`
  w `validation.ts` otrzymuje `offset` (int >= 0, domyślnie 0), `QueueMembersQueryService.listMembers` buduje
  `LIMIT $x OFFSET $y` (parametryzowane, tylko odczyt — nie dotyka trwających rozmów, AGENTS.md) +
  kontroler transmituje `offset` z query stringa. 2 nowe testy (1 SQL/parametryzacja + 1 walidacja 400 przy
  `offset` ujemnym). Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 212/212 zielone; frontend 4/4 bez zmian.
- Usuwanie kolejki (iteracja 33): `apps/backend/src/queues/delete-queue-service.ts` — weryfikacja istnienia
  kolejki + DELETE z `queue_members`, `queue_call_reports` i `queues` (FK-safe; best-effort — błąd zapisu
  gaszony, dotyczy wyłącznie przyszłych rozmów, AGENTS.md) + `rest/delete-queue-controller.ts`
  (zod; `name` wymagane) + trasa `POST /api/v1/queues/delete` w `RestServer`/`Application`.
  6 testów (3 serwisu + 1 HTTP przez prawdziwy serwer HTTP + 2 walidacyjne przez kontroler).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 210/210 zielone; frontend 4/4 bez zmian.
- Tworzenie kolejki (iteracja 32): `apps/backend/src/queues/create-queue-service.ts` — weryfikacja czy kolejka
  istnieje + INSERT do `queues` (best-effort — błąd zapisu gaszony, `ok:false`; dotyczy wyłącznie
  przyszłych rozmów, AGENTS.md) + `rest/create-queue-controller.ts` (zod; `name` wymagane, `strategy` opcjonalne) +
  trasa `POST /api/v1/queues` w `RestServer`/`Application`. 6 testów (3 serwisu + 1 HTTP przez prawdziwy serwer HTTP + 2 walidacyjne przez kontroler).
  Live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 204/204 zielone; frontend 4/4 bez zmian.
- Usuwanie członka z kolejki (iteracja 31): `apps/backend/src/queues/remove-queue-member-service.ts` —
  weryfikacja istnienia kolejki w `queues` + DELETE z `queue_members` (best-effort — błąd zapisu
  gaszony, `ok:false`; dotyczy wyłącznie przyszłych rozmów, AGENTS.md) +
  `rest/remove-queue-member-controller.ts` (zod; `queue` i `endpoint` wymagane) +
  trasa `POST /api/v1/queues/members/remove` w `RestServer`/`Application`.
  7 testów (4 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 198/198 zielone; frontend 4/4 bez zmian.
- Dodawanie członka do kolejki (iteracja 30): `apps/backend/src/queues/add-queue-member-service.ts` —
  weryfikacja istnienia kolejki w `queues` + INSERT do `queue_members` (best-effort — błąd zapisu
  gaszony, `ok:false`; insert dotyczy wyłącznie przyszłych rozmów, AGENTS.md) +
  `rest/add-queue-member-controller.ts` (zod; `queue` i `endpoint` wymagane) +
  trasa `POST /api/v1/queues/members` w `RestServer`/`Application`.
  6 testów (3 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 191/191 zielone; frontend 4/4 bez zmian.
- Podgląd członków kolejki (iteracja 29): `apps/backend/src/rest/queue-members-query-service.ts` — czyste zapytanie
  SELECT do `queue_members` JOIN `queues` (tylko odczyt — nie dotyka trwających rozmów, AGENTS.md) +
  `rest/queue-members-controller.ts` (zod; filtr `queue` + `limit`) + trasa `GET /api/v1/queues/members`
  w `RestServer`/`Application`. 3 testy (1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 185/185 zielone; frontend 4/4 bez zmian.
- Opuszczanie konference — unconference (iteracja 28): `apps/backend/src/calls/unconference-message.ts` —
  czysty builder akcji AMI `Redirect` do kontekstu `unconference` (standardowy wzorzec Asterisk — AMI nie ma
  akcji `ConferenceLeave`; Redirect przerywa ConfBridge i kończy nogę w kontekście `unconference`) +
  `unconference-service.ts` (`UnconferenceService.leaveConference`, best-effort — wyjątek gaszony, AGENTS.md) +
  `rest/unconference-controller.ts` (zod; `channel` wymagane, `target` opcjonalny — cel po opuszczeniu) +
  trasa `POST /api/v1/calls/unconference` w `RestServer`/`Application`; kontekst dialplanu `[unconference]`
  w `extensions.conf` (`Answer()` + `Hangup()`). 9 testów (3 budowniczy + 2 serwis + 3 HTTP przez
  kontroler + 1 e2e przez fake AMI TCP na localhost); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 182/182 zielone; frontend 4/4 bez zmian.
- 3-way conference (iteracja 27): `apps/backend/src/calls/conference-message.ts` — czysty builder
  akcji AMI `Redirect` do kontekstu `conference` (kanał + druga noga jako `Exten`; standardowy wzorzec
  Asterisk — AMI nie ma akcji `Conference`) + `conference-service.ts` (`ConferenceService.joinConference`,
  best-effort — wyjątek gaszony, AGENTS.md) + `rest/conference-controller.ts` (zod; `channel` i `target` wymagane)
  + trasa `POST /api/v1/calls/conference` w `RestServer`/`Application`; kontekst dialplanu `[conference]`
  w `extensions.conf` (`Answer()` + `ConfBridge(${EXTEN})`). 8 testów (2 budowniczy + 2 serwis +
  3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 173/173 zielone; frontend 4/4 bez zmian.
- Transfer rozmowy (iteracja 26): `apps/backend/src/calls/transfer-message.ts` — czysty builder
  akcji AMI `Redirect` do kontekstu `transfer` (cel = `Exten`; standardowy wzorzec Asterisk —
  AMI nie ma akcji `Transfer`) + `transfer-service.ts` (`TransferService.transfer`, best-effort — wyjątek gaszony, AGENTS.md)
  + `rest/transfer-controller.ts` (zod) + trasa `POST /api/v1/calls/transfer` w `RestServer`/`Application`;
  kontekst dialplanu `[transfer]` w `infrastructure/asterisk/extensions.conf` (`Answer()` + `Dial(PJSIP/${EXTEN})`).
  8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 165/165 zielone; frontend 4/4 bez zmian.
- Kończenie aktywnej rozmowy — hangup (iteracja 25): `apps/backend/src/calls/hangup-message.ts` — czysty builder
  akcji AMI `Redirect` do kontekstu `hangup` (ekstensja `s` = `Hangup()`; standardowy wzorzec Asterisk —
  AMI nie ma akcji `Hangup`) + `hangup-service.ts` (`HangupService.hangup`, best-effort — wyjątek gaszony, AGENTS.md)
  + `rest/hangup-controller.ts` (zod; `channel` wymagane) + trasa `POST /api/v1/calls/hangup` w
  `RestServer`/`Application`; kontekst dialplanu `[hangup]` w `infrastructure/asterisk/extensions.conf`.
  8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 157/157 zielone; frontend 4/4 bez zmian.
- Podgląd aktywnych rozmów (iteracja 24): `apps/backend/src/rest/active-calls-query-service.ts` — czyste zapytanie
  do `asterisk_events` (okno `unique_id`: DialStart/DialBegin bez DialEnd/DialHangup po nich) +
  `rest/active-calls-controller.ts` (zod, filtr kanału + limit; kontroler = tylko transport) +
  trasa `GET /api/v1/calls/active` w `RestServer`/`Application`. Tylko odczyt — brak akcji AMI, więc
  regresja rozmów wykluczona (AGENTS.md). 6 testów (2 serwisu + 3 HTTP przez kontroler + 1 przez
  Application bez bazy — degradacja zwraca pustą listę, nie błąd); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 149/149 zielone; frontend 4/4 bez zmian.
- Wstrzymanie/wznowienie kolejki (iteracja 23): `apps/backend/src/queues/pause-queue-message.ts` — czysty builder
  akcji AMI `QueuePause` (nazwa kolejki + `Operation: pause|unpause`) + `pause-queue-service.ts`
  (`PauseQueueService.pauseQueue`, best-effort — wyjątek gaszony, AGENTS.md) +
  `rest/pause-queue-controller.ts` (zod) + trasa `POST /api/v1/queues/pause` w `RestServer`/`Application`.
  8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 143/143 zielone; frontend 4/4.
- Zatrzymanie nagrywania (iteracja 22): `apps/backend/src/recording/stop-recording-message.ts` — czysty builder
  akcji AMI `StopMixMonitor` (kanał + opcjonalny plik) + `stop-recording-service.ts`
  (`StopRecordingService.stopRecording`, best-effort — wyjątek gaszony, AGENTS.md) +
  `rest/stop-recording-controller.ts` (zod; nazwa pliku ograniczona do `SAFE_FILENAME`) +
  trasa `POST /api/v1/calls/stop-record` w `RestServer`/`Application`.
  8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 135/135 zielone; frontend 4/4.
- Przekierowanie rozmowy (iteracja 21): `apps/backend/src/calls/redirect-message.ts` — czysty builder
  akcji AMI `Redirect` (kanał + Exten + opcjonalny Context) + `redirect-service.ts`
  (`RedirectService.redirect`, best-effort — wyjątek gaszony, AGENTS.md) +
  `rest/redirect-controller.ts` (zod) + trasa `POST /api/v1/calls/redirect` w `RestServer`/`Application`.
  8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
  live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 127/127 zielone; frontend 4/4.
- Nagrywanie rozmów (iteracja 20): `apps/backend/src/recording/recording-message.ts` — czysty builder
  akcji AMI `MixMonitor` (kanał + plik + opcjonalny strumień `Mix: both|in|out`) + `recording-service.ts`
  (`RecordingService.startRecording`, best-effort — wyjątek gaszony, AGENTS.md) +
  `rest/recording-controller.ts` (zod; nazwa pliku ograniczona do `SAFE_FILENAME` — ochrona przed path traversal) +
  trasa `POST /api/v1/calls/record` w `RestServer`/`Application`. 8 testów (2 budowniczy + 2 serwis +
  3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost); live na żywym Asterisku: SKIP — nie zaliczone.
  Łącznie 119/119 zielone; frontend 4/4.
- Callback klienta (iteracja 19): `apps/backend/src/callbacks/callback-message.ts` — czysty builder
  akcji AMI `Originate` dla żądania oddzwonienia (klient -> kolejka docelowa) + `callback-service.ts`
  (`CallbackService.requestCallback`, best-effort — błąd wysyłki gaszony, AGENTS.md) +
  `rest/callbacks-controller.ts` (zod) + trasa `POST /api/v1/callbacks/request` w `RestServer`/`Application`.
  8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
  live na żywym Asterisku: SKIP (sandbox blokuje 5038) — nie zaliczone. Łącznie 111/111 zielone; frontend 4/4.
- IVR menu (iteracja 18): `apps/backend/src/ivr/ivr-menu.ts` — czysty resolver `resolveIvrSelection`
  (ostatnia cyfra DTMF = wybór; spoza opcji menu -> `unknown_digit`) + `renderIvrMenuText` (deterministyczny tekst);
  `apps/backend/src/ivr/ivr-navigation-service.ts` — `IvrNavigationService.navigate` (matched -> best-effort
  Originate do kolejki docelowej; wyjątek gaszony — AGENTS.md) + `rest/ivr-controller.ts` (zod) + trasa
  `POST /api/v1/ivr/navigate` w `RestServer`/`Application`. 11 testów (4 budowniczy/serwis + 3 HTTP przez kontroler
  + 1 e2e przez fake AMI TCP na localhost + walidacja JSON); live na żywym Asterisku: SKIP. Łącznie 103/103 zielone.
- Kampanie outbound / group dial (iteracja 17): `apps/backend/src/campaigns/campaign-service.ts` —
  `OutboundCampaignService.dialCampaign` dialuje każdy cel niezależnie przez `OriginateDispatcher`
  (błąd celu gaszony — best-effort per cel, AGENTS.md) + `rest/campaigns-controller.ts` (walidacja zod, 1–500 celów)
  + trasa `POST /api/v1/campaigns/dial` w `RestServer`/`Application`. 7 testów (3 serwis + 3 HTTP + 1 e2e przez
  fake AMI TCP na localhost); live na żywym Asterisku: SKIP (sandbox blokuje 5038). Łącznie 92/92 zielone.
- Outbound origination (iteracja 16): `apps/backend/src/calls/` — `originate-message.ts` (czysty builder
  akcji AMI `Action: Originate`, CRLF, opcjonalny `Timeout`) + `originate-service.ts` (best-effort, bez wyjątku —
  AGENTS.md) + `rest/calls-controller.ts` (transport-only, walidacja zod) + trasa `POST /api/v1/calls/originate`
  w `RestServer`/`Application`; `AmiClient.sendRawAction` jako port wysyłki. 9 testów (4 budowniczy/serwis +
  4 przez HTTP + 1 e2e przez fake AMI TCP server na localhost); live na prawdziwym Asterisku: SKIP (sandbox blokuje 5038).
  Łącznie 85/85 zielone; frontend 4/4.
### Added
- Softphone/RTP (iteracja 8): `apps/backend/src/sip/` (budowniczy wiadomości SIP REGISTER + parser + `SipClient` UDP
  z Digest RFC 7616) i `SoftphoneRegistrationService`; trasa `POST /api/v1/sip/register` w Application.
  `apps/backend/src/rtp/rtp-packet.ts` — budowniczy i parser pakietu RTP (RFC 3551): poprawna 16-bit width timestamp,
  spójna semantyka pola długości rozszerzenia (bajty) między build a parse, round-trip nagłówka + payload 1:1.
  Naprawiono dwa błody parse (timestamp jako 32-bit; błędna interpretacja długości rozszerzenia) oraz wiszący test
  `sip-client` (otwarte gniazdo UDP trzymało event loop — dodany `client.close()` w teście).
  76/76 testów backendu zielone; frontend 4/4. Weryfikacja end-to-end na żywym Asterisku: SKIP (sandbox blokuje 5060/RTP).
### Added
- Etap 5 (Grafana/Loki, iteracja 15): `apps/backend/src/monitoring/loki-payload.ts` — czysty builder payloadu Loki
  (push API: streams + etykiety event/channel, znaczniki nanosekundowe); `Application.pushToLoki` wysyła logi
  best-effort (błąd gaszony — AGENTS.md). Konfiguracja kontenerów w `infrastructure/monitoring/`
  (loki/config.yml + grafana provisioning + dashboard JSON), w docker-compose za profilem `monitoring`
  — domyślny start nietknięty. 4 nowe testy (łącznie 53/53 zielone); runtime Grafana/Loki: SKIP — sandbox blokuje pull.
### Added
- Etap 5 (panel kierownika, iteracja 14): `apps/backend/src/app/supervisor-panel.ts` — czysty render HTML panelu
  kierownika (tabela `#queue-stats`: kolumny Odebrane/Porzucone/Inne/Razem, escapowanie nazw kolejek);
  trasa `GET /supervisor` w Application agreguje answered/abandoned/other per kolejka z `queue_call_reports`,
  wyjątek gaszony (degradacja, AGENTS.md). 4 testy jednostkowe + 1 integracyjny HTTP (łącznie 47/47 zielone);
  weryfikacja end-to-end na prawdziwym PG: GET /supervisor → 200 + nazwa kolejki w HTML.
- Etap 5 (monitoring, iteracja 13): `apps/backend/src/monitoring/metrics-registry.ts` — czysty rejestr metryk
  (format ekspozycji Prometheus: `# HELP`/`# TYPE`, etykiety sortowane); `Application` wystawia `GET /metrics`
  (text/plain; version=0.0.4) i zwiększa liczniki potoku zdarzeń (`asterisk_events_received_total{event}`,
  `asterisk_events_saved_total{event}`, `queue_reports_derived_total{outcome}`). 7 testów (6 jednostkowych + 1 HTTP),
  wszystkie zielone. Grafana/Loki: pending.
### Added
- Etap 4 (job-worker, iteracja 12): `apps/job-worker` — osobny proces konsumujący `asterisk_events`:
  `pipeline.ts` (poll: reader → classifier → webhook CRM → BullMQ), `main.ts` (pętla + SIGINT/SIGTERM),
  `queue-event-classifier.ts` (czysta klasyfikacja DialEnd → payload answered/abandoned/other),
  `crm-webhook-dispatcher.ts` (best-effort POST; błąd gaszony — AGENTS.md), `queue-adapter.ts` (BullMQ `queue-events`).
  Watermark = max(id) gwarantuje brak duplikatów przy restarcie workera. 19 testów jednostkowych (fake pool/queue),
  wszystkie zielone; end-to-end na żywej infra (PG + Redis + serwer przechwytujący webhooki): DialEnd → webhook 204 + job w Redis; żywe AMI: SKIP — nie zaliczone.
- Etap 4 (raporty kolejek, iteracja 11): `apps/backend/src/reports/` —
  - `queue-report-deriver.ts` — czysta funkcja `DialEnd` → wiersz raportu (answered/abandoned/other);
    deterministyczna, więc edge-triggered AMI nie tworzy sprzecznych wyników.
  - `queue-report-writer.ts` — idempotentny zapis do `queue_call_reports` (ON CONFLICT DO NOTHING na kluczu
    queue_id+source_unique_id); zwraca inserted/duplicate/unknown_queue.
  - Wpięcie w potok zdarzeń `application.ts`: każdy `DialEnd` próbuje zapisać wiersz raportu; wyjątek gaszony.
  - Migracja `004_queue_call_reports_source.sql` (kolumna `source_unique_id` + unikalny indeks) — zaaplikowana do PG.
  - Weryfikacja end-to-end na prawdziwym PG: 3 symulowane DialEnd → poprawne agregaty; powtórka → duplicate.
  - 10 testów jednostkowych (`queue-report-deriver.test.ts`, `queue-report-writer.test.ts`).
- Kompozycja aplikacji (composition root) `apps/backend/src/app/`:
  - `config.ts` — walidacja konfiguracji (zod): AMI host/port/user/secret, porty panelu/REST, opcjonalny `databaseUrl`.
  - `application.ts` — jeden serwer HTTP: `/` = panel agenta, `/api/v1/*` = REST, `/socket.io/socket.io.js` = bundle klienta.
    Potok zdarzeń AmiClient → (idempotentny zapis PG, ON CONFLICT DO NOTHING) → RealtimeService → Socket.IO `call-state`;
    wyjątki zapisu/renderu są gaszone, więc awaria bazy/frontend NIGDY nie przerywa rozmów (AGENTS.md).
  - `panel.ts` — serwerowy render HTML panelu (identyczny kontrakt `#call-events`/`#live-status` jak apps/frontend).
  - `RestServer.route` → publiczne `handle`, aby kompozycja mogła delegować REST do swojego serwera.
  - Testy integracyjne `tests/app-application.test.ts` (2): start serwuje panel + REST + bundle; stop() idempotentny.
- Etap 3 (frontend, iteracja 9): panel agenta `apps/frontend` — `src/page.ts` (render HTML, escapowanie),
  `src/server.ts` (transport-only), `src/types.ts` (kontrakt `CallStateEvent`);
  4 testy (render + 2 przez prawdziwy serwer HTTP), end-to-end zweryfikowany na prawdziwym PG.
- Etap 2 (Socket.IO, iteracja 8): stan połączeń w czasie rzeczywistym — `src/realtime/`
  (`call-state.ts` — czysta normalizacja zdarzeń AMI do kontraktu `CallStateEvent`,
  `realtime-service.ts` — pub/sub z odkupowaniem subskrypcji, `socket-io-gateway.ts` — transport tylko).
  4 testy (1 przez prawdziwy serwer Socket.IO na localhost z socket.io-client).
  Weryfikacja end-to-end z żywym AMI: SKIP (sieć sandboxa blokuje 5038) — nie zaliczone.
- Migracja `001_asterisk_events.sql`: inline `UNIQUE (event, COALESCE(unique_id, ''))` był błędem składni
  Postgresa — przeniesione na `CREATE UNIQUE INDEX`; migracja zaaplikowana do działającej bazy (tabela `asterisk_events` utworzona).
- Etap 2 (REST, iteracja 7): GET /api/v1/reports/queues — `reports-query-service.ts`
  (agregacja answered/abandoned/other przez COUNT(*) FILTER, filtry queue/from/to/outcome),
  `reports-controller.ts` (transport-only), routing w `server.ts`; migracja `003_queue_call_reports.sql`
  zaaplikowana do PG; weryfikacja ręczna INSERT 3 wierszy + SELECT (answered=1, abandoned=1, other=1, total=3).
  4 testy (1 przez prawdziwy serwer HTTP z fetch).
- Etap 2 (REST, iteracja 6): GET /api/v1/queues — `queues-query-service.ts` (filtry name ILIKE / strategy),
  `queues-controller.ts` (transport-only), routing w `server.ts`; migracja `002_queues_config.sql`
  (tabele `queues`, `queue_members`) zaaplikowana do PG; weryfikacja ręczna INSERT/SELECT na prawdziwej bazie.
  3 testy (1 przez prawdziwy serwer HTTP z fetch).
- Etap 2 (REST): warstwa HTTP `apps/backend/src/rest/` — walidacja zod (`validation.ts`),
  logika zapytań (`events-query-service.ts`), kontroler = tylko transport (`events-controller.ts`),
  serwer HTTP (`server.ts`, GET /api/v1/events). 4 testy jednostkowe (fake PG pool),
  w tym 2 przez prawdziwy serwer HTTP (fetch). Weryfikacja end-to-end z prawdziwym
  Asteriskiem: SKIP (sieć sandboxa blokuje 5038) — nie zaliczone.
- Etap 2 (klient AMI): parser ramek AMI (`apps/backend/src/ami/parser.ts`), klient TCP
  z reconnectem z backoffem (`client.ts`), idempotentny store eventów (`event-store.ts`),
  migracja `001_asterisk_events.sql`, testy jednostkowe (8/8), skrypt integracyjny
  `infrastructure/scripts/run-ami-integration.sh` (zwraca SKIP jeśli AMI nieosiągalne —
  nie traktowane jako fail). Weryfikacja end-to-end przez docker exec: Authentication accepted.
- Etap 0: struktura katalogów monorepo, README.md, AGENTS.md, git init (lokalny commit `5be2c3e`).
- Etap 1 (konfiguracja): PJSIP endpoints 101/102 (`infrastructure/asterisk/pjsip.conf`),
  dialplan 500=echo / 600=queue / 101,102=direct (`extensions.conf`),
  queue `callcenter-queue` ringall (`queues.conf`),
  Dockerfile budujący Asterisk 22.8.2 ze źródła GitHub (obraz Docker Hub offline),
  docker-compose.yml (asterisk + postgres + redis).
- Etap 1 (runtime, iteracja 3): obraz `centrala/asterisk:22.8.2` zbudowany i uruchomiony (`cc-asterisk`);
  dialplan 500/600/101/102 zweryfikowany; echo 500 testowany przez dialplan;
  test SIP end-to-end sipp→Asterisk (INVITE → 180/183 → 200 → ACK → BYE → 200) dla 500 i 600;
  scenariusz sipp `tests/sipp/uac_basic.xml` (bez `[auto_media_port]`, recv 180 obowiązkowy, BYE w CDATA).

### Notes
- Sipp 3.7.2 nie rozpoznaje `[auto_media_port]`; scenariusze XML pisane ręcznie go nie używają.
- `queues.conf` emituje łagodny warning o nieznanych słowach kluczowych — działanie OK.
- Brak testów jednostkowych jeszcze (Etap 2+).