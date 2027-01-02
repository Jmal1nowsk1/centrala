# ROADMAP — Self-hosted Call Center PBX

Cel: self-hostowana centrala telefoniczna (PBX) dla Call Center z panelami agencji.
Zasada nadrzędna: awaria frontendu/backendu/CRM NEVER PRZERYWA trwających rozmów.
Telefonia żyje w Asterisku (dialplan, app_queue, MixMonitor); Node tylko steruje i raportuje.

## Etapy

### Etap 0 — Fundament repo ✅ (zakończony)
- [x] Struktura katalogów monorepo (apps/, packages/, infrastructure/, docs/, scripts/, tests/)
- [x] README.md, AGENTS.md
- [x] Inicjalizacja git (lokalnie; bez push — bez zgody)

### Etap 1 — Asterisk w Dockerze (PJSIP, etapy bazowe) ✅ (zakończony)
- [x] Konfiguracja PJSIP: endpointy 101/102, transport UDP 5060
- [x] Dialplan: 500 = echo test, 600 = kolejka callcenter-queue, 101/102 = direct
- [x] queues.conf: kolejka 600 z memberami PJSIP/101, PJSIP/102
- [x] Dockerfile (Asterisk 22.8.2 ze źródła GitHub archive — obraz Docker Hub offline)
- [x] docker-compose.yml (asterisk + postgres + redis)
- [x] Build obrazu i uruchomienie kontenera `cc-asterisk`
- [x] Weryfikacja: `asterisk -rx "dialplan show"` (500/600/101/102 widoczne), res_queue załadowany
- [x] Test połączenia przez sipp: 500 echo — INVITE → 180 → 200 → ACK → BYE → 200
- [x] Test kolejki 600 przez sipp: INVITE → 180/183 → 200 → ACK → BYE → 200 (app_queue)
- [x] Weryfikacja RTP (budowniczy + parser pakietów, RFC 3551): `src/rtp/rtp-packet.ts` —
      build→parse round-trip ( nagłówek stały + opcjonalne rozszerzenie + payload), 7 testów jednostkowych.
      End-to-end audio dwukierunkowe na prawdziwym Asterisku: SKIP (sieć sandboxa blokuje RTP) — nie zaliczone.
- [x] Rejestracja softphone'ów 101/102 i test 101→102 — `src/sip/` (budownicze wiadomości SIP + parser +
      `SipClient` UDP z Digest RFC 7616) + `SoftphoneRegistrationService` + `POST /api/v1/sip/register`
      w Application; 6 testów (4 message/client + 2 przez Application z fake SIP serverem na localhost).
      End-to-end na prawdziwym Asterisku: SKIP (sieć sandboxa blokuje 5060 z hosta) — nie zaliczone.
- [x] Outbound origination: `src/calls/originate-message.ts` (czysty builder `Action: Originate`) +
      `src/calls/originate-service.ts` (best-effort, wyjątki gaszone — AGENTS.md) + `rest/calls-controller.ts`
      (zod) + trasa `POST /api/v1/calls/originate` w `RestServer`/`Application`; `AmiClient.sendRawAction`.
      9 testów (4 budowniczy/serwis + 4 HTTP + 1 e2e przez fake AMI TCP na localhost); żywe AMI: SKIP — nie zaliczone.
- [x] Kampanie outbound (group dial): `src/campaigns/campaign-service.ts` (dialuje każdy cel niezależnie,
      best-effort per cel — AGENTS.md) + `rest/campaigns-controller.ts` (zod, 1–500 celów) +
      `POST /api/v1/campaigns/dial` w `RestServer`/`Application`; 7 testów (3 serwis + 3 HTTP + 1 e2e przez
      fake AMI TCP na localhost); live na żywym Asterisku: SKIP — nie zaliczone.
- [x] IVR menu (nawigacja DTMF): `src/ivr/ivr-menu.ts` (czysty resolver wyboru z opcji menu; ostatnia cyfra
      sekwencji = wybór; spoza menu -> unknown_digit) + `src/ivr/ivr-navigation-service.ts` (matched ->
      best-effort Originate do kolejki docelowej; wyjątki gaszone — AGENTS.md) + `rest/ivr-controller.ts` (zod) +
      trasa `POST /api/v1/ivr/navigate` w `RestServer`/`Application`; 11 testów (4 budowniczy/serwis +
      3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost + walidacja JSON);
      live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 103/103 zielone.
- [x] Callback klienta (oddzwońnienie): `src/callbacks/callback-message.ts` (czysty builder `Action: Originate`
       dla żądania oddzwonienia: kanał klienta -> Extn = kolejka docelowa) + `callback-service.ts`
       (`CallbackService.requestCallback`, best-effort — wyjątki gaszone, AGENTS.md) +
       `rest/callbacks-controller.ts` (zod) + trasa `POST /api/v1/callbacks/request` w `RestServer`/`Application`;
       8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 111/111 zielone (frontend 4/4).
- [x] Nagrywanie rozmów (MixMonitor): `src/recording/recording-message.ts` (czysty builder `Action: MixMonitor`:
       kanał + plik + opcjonalny strumień `Mix`; nazwa pliku ograniczona do znaku bezpiecznym — ochrona przed
       path traversal) + `recording-service.ts` (`RecordingService.startRecording`, best-effort — wyjątek gaszony, AGENTS.md)
       + `rest/recording-controller.ts` (zod) + trasa `POST /api/v1/calls/record` w `RestServer`/`Application`;
       8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 119/119 zielone.
- [x] Przekierowanie rozmowy: `src/calls/redirect-message.ts` (czysty builder `Action: Redirect`:
       kanał + Exten + opcjonalny `Context`) + `redirect-service.ts` (`RedirectService.redirect`,
       best-effort — wyjątek gaszony, AGENTS.md) + `rest/redirect-controller.ts` (zod) +
       trasa `POST /api/v1/calls/redirect` w `RestServer`/`Application`;
       8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 127/127 zielone.
- [x] Zatrzymanie nagrywania (StopMixMonitor): `src/recording/stop-recording-message.ts` (czysty builder
       `Action: StopMixMonitor`: kanał + opcjonalny `File`; nazwa pliku ograniczona do znaku bezpiecznym —
       ochrona przed path traversal) + `stop-recording-service.ts` (`StopRecordingService.stopRecording`,
       best-effort — wyjątek gaszony, AGENTS.md) + `rest/stop-recording-controller.ts` (zod) +
       trasa `POST /api/v1/calls/stop-record` w `RestServer`/`Application`;
       8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 135/135 zielone.
- [x] Wstrzymanie/wznowienie kolejki: `src/queues/pause-queue-message.ts` (czysty builder `Action: QueuePause`:
       nazwa kolejki + `Operation: pause|unpause`) + `pause-queue-service.ts` (`PauseQueueService.pauseQueue`,
       best-effort — wyjątek gaszony, AGENTS.md) + `rest/pause-queue-controller.ts` (zod) +
       trasa `POST /api/v1/queues/pause` w `RestServer`/`Application`;
       8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 143/143 zielone.
- [x] Podgląd aktywnych rozmów (iteracja 24): `src/rest/active-calls-query-service.ts` (czyste zapytanie do
       `asterisk_events`: DialStart/DialBegin bez DialEnd/DialHangup = aktywna rozmowa; filtr kanału + limit) +
       `rest/active-calls-controller.ts` (zod) + trasa `GET /api/v1/calls/active` w `RestServer`/`Application`;
       6 testów (2 serwisu + 3 HTTP przez kontroler + 1 przez Application bez bazy — pusta lista, nie błąd);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 149/149 zielone.
- [x] Kończenie aktywnej rozmowy — hangup (iteracja 25): `src/calls/hangup-message.ts` (czysty builder `Action: Redirect`
        do kontekstu `hangup`; standardowy wzorzec Asterisk — AMI nie ma akcji `Hangup`) +
        `hangup-service.ts` (`HangupService.hangup`, best-effort — wyjątek gaszony, AGENTS.md) +
        `rest/hangup-controller.ts` (zod; `channel` wymagane) + trasa `POST /api/v1/calls/hangup`
        w `RestServer`/`Application`; kontekst dialplanu `[hangup]` (`Hangup()` na exten `s`) w `extensions.conf`;
        8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
        live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 157/157 zielone.
- [x] Transfer rozmowy (iteracja 26): `src/calls/transfer-message.ts` (czysty builder `Action: Redirect` do kontekstu
        `transfer` — standardowy wzorzec Asterisk, bo AMI nie ma akcji `Transfer`) +
        `transfer-service.ts` (`TransferService.transfer`, best-effort — wyjątek gaszony, AGENTS.md) +
        `rest/transfer-controller.ts` (zod) + trasa `POST /api/v1/calls/transfer` w `RestServer`/`Application`;
        kontekst dialplanu `[transfer]` (`Answer()` + `Dial(PJSIP/${EXTEN})`) w `extensions.conf`;
        8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
        live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 165/165 zielone.
- [x] 3-way conference (iteracja 27): `src/calls/conference-message.ts` (czysty builder `Action: Redirect` do kontekstu
         `conference` — standardowy wzorzec Asterisk, bo AMI nie ma akcji `Conference`) +
         `conference-service.ts` (`ConferenceService.joinConference`, best-effort — wyjątek gaszony, AGENTS.md) +
         `rest/conference-controller.ts` (zod) + trasa `POST /api/v1/calls/conference` w `RestServer`/`Application`;
         kontekst dialplanu `[conference]` (`Answer()` + `ConfBridge(${EXTEN})`) w `extensions.conf`;
         8 testów (2 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
         live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 173/173 zielone.
- [x] Opuszczanie konference — unconference (iteracja 28): `src/calls/unconference-message.ts` (czysty builder
         `Action: Redirect` do kontekstu `unconference` — standardowy wzorzec Asterisk, bo AMI nie ma akcji
         `ConferenceLeave`; Redirect przerywa ConfBridge i koniec nogi) +
         `unconference-service.ts` (`UnconferenceService.leaveConference`, best-effort — wyjątek gaszony, AGENTS.md) +
         `rest/unconference-controller.ts` (zod; `channel` wymagane, `target` opcjonalny) +
         trasa `POST /api/v1/calls/unconference` w `RestServer`/`Application`;
         kontekst dialplanu `[unconference]` (`Answer()` + `Hangup()`) w `extensions.conf`;
         9 testów (3 budowniczy + 2 serwis + 3 HTTP przez kontroler + 1 e2e przez fake AMI TCP na localhost);
         live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 182/182 zielone.

- [x] Podgląd członków kolejki (iteracja 29): `src/rest/queue-members-query-service.ts` (czyste zapytanie SELECT
      do `queue_members` JOIN `queues` — tylko odczyt, nie dotyka trwających rozmów, AGENTS.md) +
      `rest/queue-members-controller.ts` (zod; filtr `queue` + `limit`) +
      trasa `GET /api/v1/queues/members` w `RestServer`/`Application`;
      3 testy (1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler);
      live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 185/185 zielone.

- [x] Dodawanie członka do kolejki (iteracja 30): `src/queues/add-queue-member-service.ts` (weryfikacja istnienia
       kolejki + INSERT do `queue_members`; best-effort — błąd zapisu gaszony, dotyczy wyłącznie
       przyszłych rozmów, AGENTS.md) + `rest/add-queue-member-controller.ts` (zod; `queue` i `endpoint`
       wymagane) + trasa `POST /api/v1/queues/members` w `RestServer`/`Application`;
       6 testów (3 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 191/191 zielone.

- [x] Usuwanie członka kolejki (iteracja 31): `src/queues/remove-queue-member-service.ts` (DELETE z
       `queue_members` po weryfikacji istnienia kolejki; best-effort — błąd zapisu gaszony, dotyczy
       wyłącznie przyszłych rozmów, AGENTS.md) + `rest/remove-queue-member-controller.ts` (zod;
       `queue` i `endpoint` wymagane) + trasa `POST /api/v1/queues/members/remove` w `RestServer`/`Application`;
       7 testów (4 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 198/198 zielone.

- [x] Tworzenie kolejki (iteracja 32): `src/queues/create-queue-service.ts` (weryfikacja czy kolejka istnieje +
        INSERT do `queues`; best-effort — błąd zapisu gaszony, dotyczy wyłącznie przyszłych rozmów, AGENTS.md) +
        `rest/create-queue-controller.ts` (zod; `name` wymagane, `strategy` opcjonalne) +
        trasa `POST /api/v1/queues` w `RestServer`/`Application`;
        6 testów (3 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler);
        live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 204/204 zielone.

- [x] Usuwanie kolejki (iteracja 33): `src/queues/delete-queue-service.ts` (weryfikacja istnienia kolejki +
         DELETE z `queue_members`/`queue_call_reports`/`queues` — FK-safe; best-effort — błąd zapisu gaszony,
         dotyczy wyłącznie przyszłych rozmów, AGENTS.md) + `rest/delete-queue-controller.ts` (zod; `name` wymagane) +
         trasa `POST /api/v1/queues/delete` w `RestServer`/`Application`;
         6 testów (3 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler);
         live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 210/210 zielone.

- [x] Paginacja członków kolejki `offset` (iteracja 34): `validation.ts` (schemat `queueMembersQuerySchema` z `offset`
       int >= 0, domyślnie 0) + `queue-members-query-service.ts` (LIMIT/OFFSET parametryzowane; tylko odczyt —
       nie dotyka trwających rozmów, AGENTS.md) + kontroler transmituje `offset`;
       2 nowe testy (1 SQL/parametryzacja + 1 walidacja 400 przy `offset` ujemnym);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 212/212 zielone.

- [x] Opcjonalny flag `paused` przy dodawaniu członka (iteracja 35): `add-queue-member-controller.ts` (zod;
       `paused` opcjonalny w `addQueueMemberBodySchema`) + `add-queue-member-service.ts` (INSERT kolumny `paused`,
       domyślnie false; best-effort — dotyczy wyłącznie przyszłych rozmów, AGENTS.md);
       1 nowy test serwisu (flaga `paused:true` trafia do parametrów); live na żywym Asterisku: SKIP —
       nie zaliczone. Łącznie 213/213 zielone.

- [x] Wstrzymanie/wznowienie pojedynczego członka kolejki (iteracja 36): `pause-queue-member-service.ts` (weryfikacja
       istnienia kolejki + UPDATE `queue_members.paused`; best-effort — dotyczy wyłącznie przyszłych rozmów,
       AGENTS.md) + `rest/pause-queue-member-controller.ts` (zod; `queue`, `endpoint`, `paused` wymagane) +
       trasa `POST /api/v1/queues/members/pause` w `RestServer`/`Application`;
       8 testów (5 serwisu + 1 HTTP przez prawdziwy serwer + 2 walidacyjne przez kontroler);
       live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 221/221 zielone.

- [x] Podgląd stanu członków kolejki (iteracja 37): `rest/member-status-query-service.ts` (tylko odczyt SELECT
       `queue_members JOIN queues`; filtry `queue`/`endpoint` parametryzowane; best-effort — błąd zapytania
       zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `rest/member-status-controller.ts` (zod;
       `queue`/`endpoint` opcjonalne) + trasa `GET /api/v1/queues/members/status` w `RestServer`/`Application`;
       6 testów (1 HTTP przez prawdziwy serwer + 3 SQL/parametryzacja + 1 walidacja 400 + 1 best-effort przy
       awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone. Łącznie 227/227 zielone.

- [x] Filtr `paused` w podglądzie stanu członków (iteracja 38): `validation.ts` (`memberStatusQuerySchema.paused`,
       enum `true|false`) + `rest/member-status-query-service.ts` (warunek `m.paused = $n::boolean`, parametryzowany;
       tylko odczyt — nie dotyka trwających rozmów, AGENTS.md) + kontroler transmituje `paused`;
       2 nowe testy (SQL/parametryzacja + walidacja 400); live na żywym Asterisku: SKIP — nie zaliczone.
       Łącznie 229/229 zielone.

- [x] Agregacja stanu członków kolejki (iteracja 39): `validation.ts` (`memberSummaryQuerySchema`; `queue` opcjonalny) +
        `rest/member-summary-query-service.ts` (tylko odczyt: `queue_members JOIN queues`, `COUNT(*) FILTER` po
        `paused`; best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
        `rest/member-summary-controller.ts` (zod) + trasa `GET /api/v1/queues/members/summary` w
        `RestServer`/`Application`; 5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja +
        1 brak filtrów + 1 walidacja 400 + 1 best-effort przy awarii bazy); live na żywym Asterisku:
        SKIP — nie zaliczone. Łącznie 234/234 zielone.

- [x] Podgląd dostępnych (niepauzowanych) członków kolejki (iteracja 40): `validation.ts`
        (`availableMembersQuerySchema`; `queue` opcjonalny) +
        `rest/available-members-query-service.ts` (tylko odczyt: `queue_members JOIN queues`,
        warunek `NOT COALESCE(m.paused, false)`; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
        rozmów, AGENTS.md) + `rest/available-members-controller.ts` (zod) +
        trasa `GET /api/v1/queues/members/available` w `RestServer`/`Application`;
        5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
        best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
        Łącznie 239/239 zielone.

- [x] Podgląd niedostępnych (wstrzymanych) członków kolejki (iteracja 41): `validation.ts`
        (`unavailableMembersQuerySchema`; `queue` opcjonalny) +
        `rest/unavailable-members-query-service.ts` (tylko odczyt: `queue_members JOIN queues`,
        warunek `COALESCE(m.paused, false)`; komplementuje widok `available` z iteracji 40; best-effort —
        błąd zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
        `rest/unavailable-members-controller.ts` (zod) +
        trasa `GET /api/v1/queues/members/unavailable` w `RestServer`/`Application`;
        5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
        best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
        Łącznie 244/244 zielone.

- [x] Lista szczegółowa porzuconych rozmów (iteracja 42): `validation.ts`
        (`abandonedCallsQuerySchema`; `queue`/`from`/`to` opcjonalne) +
        `rest/abandoned-calls-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
        warunek `outcome = 'abandoned'`; komplementuje agregację `GET /api/v1/reports/queues` — ten endpoint
        zwraca szczegóły per wywołanie; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
        rozmów, AGENTS.md) + `rest/abandoned-calls-controller.ts` (zod) +
        trasa `GET /api/v1/reports/abandoned-calls` w `RestServer`/`Application`;
        5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
        best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
        Łącznie 249/249 zielone.

- [x] Lista szczegółowa odebranych rozmów (iteracja 43): `validation.ts`
        (`answeredCallsQuerySchema`; `queue`/`from`/`to` opcjonalne) +
        `rest/answered-calls-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
        warunek `outcome = 'answered'`; komplementuje agregację `GET /api/v1/reports/queues` — ten endpoint
        zwraca szczegóły per wywołanie; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
        rozmów, AGENTS.md) + `rest/answered-calls-controller.ts` (zod) +
        trasa `GET /api/v1/reports/answered-calls` w `RestServer`/`Application`;
        5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
        best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
        Łącznie 254/254 zielone.

- [x] Lista szczegółowa rozmów z nieznanym wynikiem (iteracja 44): `validation.ts`
        (`otherCallsQuerySchema`; `queue`/`from`/`to` opcjonalne) +
        `rest/other-calls-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
        warunek `outcome = 'other'`; komplementuje agregację `GET /api/v1/reports/queues` — ten endpoint
        zwraca szczegóły per wywołanie; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
        rozmów, AGENTS.md) + `rest/other-calls-controller.ts` (zod) +
        trasa `GET /api/v1/reports/other-calls` w `RestServer`/`Application`;
        5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
        best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
        Łącznie 259/259 zielone.

 - [x] Szczegółowa lista wszystkich rozmów (iteracja 45): `validation.ts`
         (`callsQuerySchema`; `queue`/`from`/`to` opcjonalne) +
         `rest/calls-report-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`, bez warunku
         `outcome` — wszystkie wyniki łącznie per wywołanie; komplementuje agregację
         `GET /api/v1/reports/queues` oraz listy per wynik z iteracji 42–44; best-effort — błąd zapytania
         zwraca pustą listę, nie przerywa rozmów, AGENTS.md) + `rest/calls-report-controller.ts` (zod) +
         trasa `GET /api/v1/reports/calls` w `RestServer`/`Application`;
         5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
         best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
         Łącznie 264/264 zielone.

 - [x] Zbiorcza statystyka raportów (iteracja 46): `validation.ts`
         (`reportSummaryQuerySchema`; `queue`/`from`/`to` opcjonalne) +
         `rest/report-summary-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
         `COUNT(*) FILTER` per wynik — jedna zbiorcza liczba answered/abandoned/other;
         komplementuje agregację per kolejka `GET /api/v1/reports/queues`; best-effort — błąd
         zapytania zwraca zera, nie przerywa rozmów, AGENTS.md) +
         `rest/report-summary-controller.ts` (zod) +
         trasa `GET /api/v1/reports/summary` w `RestServer`/`Application`;
         5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
         best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
         Łącznie 269/269 zielone.

 - [x] Godzinowy podział statystyki raportów (iteracja 48): `validation.ts`
         (`hourlyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
         `rest/hourly-report-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
         `GROUP BY EXTRACT(HOUR FROM occurred_at AT TIME ZONE 'UTC')` — podział po godzinach 0–23
         z licznikami answered/abandoned/other; komplementuje dzienny szereg `GET /api/v1/reports/daily`;
         best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
         `rest/hourly-report-controller.ts` (zod) +
         trasa `GET /api/v1/reports/hourly` w `RestServer`/`Application`;
         5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
         best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
         Łącznie 279/279 zielone.

 - [x] Miesięczny podział statystyki raportów (iteracja 49): `validation.ts`
         (`monthlyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
         `rest/monthly-report-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
         `GROUP BY date_trunc('month', occurred_at AT TIME ZONE 'UTC')` — podział po miesiącach
         z licznikami answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`
         i godzinowy `GET /api/v1/reports/hourly`; best-effort — błąd zapytania zwraca pustą listę,
         nie przerywa rozmów, AGENTS.md) +
         `rest/monthly-report-controller.ts` (zod) +
         trasa `GET /api/v1/reports/monthly` w `RestServer`/`Application`;
         5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
         best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
         Łącznie 284/284 zielone.

 - [x] Tygodniowy podział statystyki raportów (iteracja 50): `validation.ts`
         (`weeklyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
         `rest/weekly-report-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
         `GROUP BY date_trunc('week', occurred_at AT TIME ZONE 'UTC')` — podział po tygodniach ISO
         z licznikami answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`,
         godzinowy `GET /api/v1/reports/hourly` i miesięczny `GET /api/v1/reports/monthly`;
         best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
         `rest/weekly-report-controller.ts` (zod) +
         trasa `GET /api/v1/reports/weekly` w `RestServer`/`Application`;
         5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
         best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
         Łącznie 289/289 zielone.

 - [x] Kwartalny podział statystyki raportów (iteracja 51): `validation.ts`
         (`quarterlyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
         `rest/quarterly-report-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
         `GROUP BY date_trunc('quarter', occurred_at AT TIME ZONE 'UTC')` — podział po kwartałach
         z licznikami answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`,
         godzinowy `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly` i tygodniowy
         `GET /api/v1/reports/weekly`; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
         rozmów, AGENTS.md) + `rest/quarterly-report-controller.ts` (zod) +
         trasa `GET /api/v1/reports/quarterly` w `RestServer`/`Application`;
         5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
         best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
         Łącznie 294/294 zielone.

  - [x] Roczny podział statystyki raportów (iteracja 52): `validation.ts`
          (`yearlyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
          `rest/yearly-report-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
          `GROUP BY date_trunc('year', occurred_at AT TIME ZONE 'UTC')` — podział po latach
          z licznikami answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`,
          godzinowy `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly`,
          tygodniowy `GET /api/v1/reports/weekly` i kwartalny `GET /api/v1/reports/quarterly`;
          best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
          `rest/yearly-report-controller.ts` (zod) +
          trasa `GET /api/v1/reports/yearly` w `RestServer`/`Application`;
          5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
          best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
          Łącznie 299/299 zielone.

   - [x] Podział statystyki raportów według dnia tygodnia (iteracja 53): `validation.ts`
          (`dayOfWeekReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
          `rest/day-of-week-report-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
          `GROUP BY to_char(occurred_at AT TIME ZONE 'UTC', 'Day')` — podział po dniach tygodnia Mon–Sun
          z licznikami answered/abandoned/other; komplementuje dzienny `GET /api/v1/reports/daily`,
          godzinowy `GET /api/v1/reports/hourly`, miesięczny `GET /api/v1/reports/monthly`,
          tygodniowy `GET /api/v1/reports/weekly`, kwartalny `GET /api/v1/reports/quarterly` i roczny
          `GET /api/v1/reports/yearly`; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
          rozmów, AGENTS.md) + `rest/day-of-week-report-controller.ts` (zod) +
          trasa `GET /api/v1/reports/day-of-week` w `RestServer`/`Application`;
          5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
          best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
          Łącznie 304/304 zielone.

   - [x] Podział statystyki raportów według godzin pracy biura (iteracja 54): `validation.ts`
          (`businessHoursReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
          `rest/business-hours-report-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
          `GROUP BY CASE WHEN EXTRACT(ISODOW FROM occurred_at AT TIME ZONE 'UTC') <= 5 AND
          EXTRACT(HOUR ...) BETWEEN 8 AND 17` — podział po koszykach "business" (pon.–pt.,
          08:00–17:59) i "outside" z licznikami answered/abandoned/other; komplementuje dzienny
          `GET /api/v1/reports/daily`, godzinowy `GET /api/v1/reports/hourly`, miesięczny
          `GET /api/v1/reports/monthly`, tygodniowy `GET /api/v1/reports/weekly`, kwartalny
          `GET /api/v1/reports/quarterly`, roczny `GET /api/v1/reports/yearly` i
          `GET /api/v1/reports/day-of-week`; best-effort — błąd zapytania zwraca pustą listę, nie
          przerywa rozmów, AGENTS.md) + `rest/business-hours-report-controller.ts` (zod) +
          trasa `GET /api/v1/reports/business-hours` w `RestServer`/`Application`;
          5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
          best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
          Łącznie 309/309 zielone.

   - [x] Ranking kolejek wg statystyki raportów (iteracja 55): `validation.ts`
          (`queueRankingQuerySchema`; `queue`/`from`/`to` opcjonalne) +
          `rest/queue-ranking-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
          `ORDER BY answered DESC, q.name` — posortowany wg liczbie odebranych per kolejka
          z licznikami answered/abandoned/other/total i wskaźnikiem answerRate = answered/total;
          komplementuje `GET /api/v1/reports/queues` (lista per-queue), `GET /api/v1/reports/summary`,
          `GET /api/v1/reports/daily`, `GET /api/v1/reports/hourly`, `GET /api/v1/reports/monthly`,
          `GET /api/v1/reports/weekly`, `GET /api/v1/reports/quarterly`, `GET /api/v1/reports/yearly`,
          `GET /api/v1/reports/day-of-week` i `GET /api/v1/reports/business-hours`;
          best-effort — błąd zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
          `rest/queue-ranking-controller.ts` (zod) +
          trasa `GET /api/v1/reports/queue-ranking` w `RestServer`/`Application`;
          5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
          best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
          Łącznie 314/314 zielone.

   - [x] Wskaźnik odebrań answer rate (iteracja 56): `validation.ts`
          (`answerRateQuerySchema`; `queue`/`from`/`to` opcjonalne) +
          `rest/answer-rate-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues` —
          liczniki answered/abandoned/other/total oraz answerRate = answered/total, 0 gdy
          brak rozmów; komplementuje `GET /api/v1/reports/queues`, `GET /api/v1/reports/summary`,
          `GET /api/v1/reports/daily`, `GET /api/v1/reports/hourly`, `GET /api/v1/reports/monthly`,
          `GET /api/v1/reports/weekly`, `GET /api/v1/reports/quarterly`, `GET /api/v1/reports/yearly`,
          `GET /api/v1/reports/day-of-week`, `GET /api/v1/reports/business-hours` i
          `GET /api/v1/reports/queue-ranking`; best-effort — błąd zapytania zwraca zerowe liczniki, nie
          przerywa rozmów, AGENTS.md) + `rest/answer-rate-controller.ts` (zod) +
          trasa `GET /api/v1/reports/answer-rate` w `RestServer`/`Application`;
          5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
          best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
          Łącznie 319/319 zielone.

   - [x] Wskaźnik porzuceń abandon rate (iteracja 57): `validation.ts`
           (`abandonRateQuerySchema`; `queue`/`from`/`to` opcjonalne) +
           `rest/abandon-rate-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues` —
           liczniki answered/abandoned/other/total oraz abandonRate = abandoned/total, 0 gdy
           brak rozmów; komplementuje `GET /api/v1/reports/answer-rate` oraz `GET /api/v1/reports/queues`,
           `GET /api/v1/reports/summary`, `GET /api/v1/reports/daily`, `GET /api/v1/reports/hourly`,
           `GET /api/v1/reports/monthly`, `GET /api/v1/reports/weekly`, `GET /api/v1/reports/quarterly`,
           `GET /api/v1/reports/yearly`, `GET /api/v1/reports/day-of-week` i
           `GET /api/v1/reports/business-hours`; best-effort — błąd zapytania zwraca zerowe liczniki, nie
           przerywa rozmów, AGENTS.md) + `rest/abandon-rate-controller.ts` (zod) +
           trasa `GET /api/v1/reports/abandon-rate` w `RestServer`/`Application`;
           5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
           best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
           Łącznie 324/324 zielone.

   - [x] Alerty progowe wskaźnika odebrań answer rate (iteracja 58): `validation.ts`
           (`answerRateAlertsQuerySchema`; `queue`/`from`/`to`/`threshold` opcjonalne) +
           `rest/answer-rate-alerts-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues` —
           lista kolejek, których answerRate = answered/total (0 gdy brak rozmów) jest poniżej
           `threshold`, jeśli podany; komplementuje `GET /api/v1/reports/answer-rate`,
           `GET /api/v1/reports/abandon-rate`, `GET /api/v1/reports/queue-ranking` oraz podziałami
           daily/hourly/monthly/weekly/quarterly/yearly/day-of-week/business-hours; best-effort —
           błąd zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
           `rest/answer-rate-alerts-controller.ts` (zod) +
           trasa `GET /api/v1/reports/answer-rate-alerts` w `RestServer`/`Application`;
           6 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 HAVING z progiem +
           1 brak filtrów + walidacja 400 + best-effort przy awarii bazy); live na żywym Asterisku:
           SKIP — nie zaliczone. Łącznie 330/330 zielone.

    - [x] Alerty progowe wskaźnika porzuceń abandon rate (iteracja 59): `validation.ts`
           (`abandonRateAlertsQuerySchema`; `queue`/`from`/`to`/`threshold` opcjonalne) +
           `rest/abandon-rate-alerts-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues` —
           lista kolejek, których abandonRate = abandoned/total (0 gdy brak rozmów) jest równy
           lub wyższy niż `threshold`, jeśli podany; komplementuje `GET /api/v1/reports/answer-rate`,
           `GET /api/v1/reports/abandon-rate`, `GET /api/v1/reports/answer-rate-alerts`,
           `GET /api/v1/reports/queue-ranking` oraz podziałami daily/hourly/monthly/weekly/quarterly/
           yearly/day-of-week/business-hours; best-effort — błąd zapytania zwraca pustą listę, nie przerywa
           rozmów, AGENTS.md) + `rest/abandon-rate-alerts-controller.ts` (zod) +
           trasa `GET /api/v1/reports/abandon-rate-alerts` w `RestServer`/`Application`;
           6 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 HAVING z progiem +
           1 brak filtrów + walidacja 400 + best-effort przy awarii bazy); live na żywym Asterisku:
           SKIP — nie zaliczone. Łącznie 336/336 zielone.

    - [x] Dzienny trend wskaźnika porzuceń abandon rate (iteracja 60): `validation.ts`
           (`abandonRateTrendQuerySchema`; `queue`/`from`/`to` opcjonalne) +
           `rest/abandon-rate-trend-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
           `GROUP BY occurred_at::date` — szeregowy podział dzienny z wskaźnikiem abandonRate =
           abandoned/total (0 gdy w danym dniu brak rozmów); komplementuje
           `GET /api/v1/reports/abandon-rate` (jeden zbiorczy wskaźnik) i `GET /api/v1/reports/daily`
           (podział liczników answered/abandoned/other); best-effort — błąd zapytania zwraca
           pustą serię, nie przerywa rozmów, AGENTS.md) + `rest/abandon-rate-trend-controller.ts` (zod) +
           trasa `GET /api/v1/reports/abandon-rate-trend` w `RestServer`/`Application`;
           6 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z
           GROUP BY day + 1 brak filtrów + walidacja 400 + best-effort przy awarii bazy); live na
           żywym Asterisku: SKIP — nie zaliczone. Łącznie 342/342 zielone.

     - [x] Dzienny trend wskaźnika odebrań answer rate (iteracja 61): `validation.ts`
           (`answerRateTrendQuerySchema`; `queue`/`from`/`to` opcjonalne) +
           `rest/answer-rate-trend-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
           `GROUP BY occurred_at::date` — szeregowy podział dzienny z wskaźnikiem answerRate =
           answered/total (0 gdy w danym dniu brak rozmów); komplementuje
           `GET /api/v1/reports/answer-rate` (jeden zbiorczy wskaźnik), `GET /api/v1/reports/daily`
           (podział liczników answered/abandoned/other) oraz `GET /api/v1/reports/abandon-rate-trend`;
           best-effort — błąd zapytania zwraca pustą serię, nie przerywa rozmów, AGENTS.md) +
           `rest/answer-rate-trend-controller.ts` (zod) +
           trasa `GET /api/v1/reports/answer-rate-trend` w `RestServer`/`Application`;
           6 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z
           GROUP BY day + 1 brak filtrów + walidacja 400 + best-effort przy awarii bazy); live na
           żywym Asterisku: SKIP — nie zaliczone. Łącznie 348/348 zielone.

     - [x] Miesięczny trend wskaźnika odebrań answer rate (iteracja 62): `validation.ts`
           (`monthlyAnswerRateQuerySchema`; `queue`/`from`/`to` opcjonalne) +
           `rest/monthly-answer-rate-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
           `GROUP BY month` — szeregowy podział miesięczny z wskaźnikiem answerRate = answered/total
           (0 gdy w danym miesiącu brak rozmów); komplementuje `GET /api/v1/reports/answer-rate-trend`
           (dzienny szereg), `GET /api/v1/reports/monthly` (podział liczników answered/abandoned/other) oraz
           `GET /api/v1/reports/answer-rate`; best-effort — błąd zapytania zwraca pustą serię, nie przerywa
           rozmów, AGENTS.md) + `rest/monthly-answer-rate-controller.ts` (zod) +
           trasa `GET /api/v1/reports/monthly-answer-rate` w `RestServer`/`Application`;
           6 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z
           GROUP BY month + 1 brak filtrów + walidacja 400 + best-effort przy awarii bazy); live na
           żywym Asterisku: SKIP — nie zaliczone. Łącznie 354/354 zielone.

     - [x] Miesięczny trend wskaźnika porzuceń abandon rate (iteracja 63): `validation.ts`
           (`monthlyAbandonRateQuerySchema`; `queue`/`from`/`to` opcjonalne) +
           `rest/monthly-abandon-rate-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
           `GROUP BY month` — szeregowy podział miesięczny z wskaźnikiem abandonRate = abandoned/total
           (0 gdy w danym miesiącu brak rozmów); komplementuje `GET /api/v1/reports/monthly-answer-rate`
           (miesięczny szereg odebrań), `GET /api/v1/reports/abandon-rate-trend` (dzienny szereg) oraz
           `GET /api/v1/reports/monthly` (podział liczników answered/abandoned/other); best-effort —
           błąd zapytania zwraca pustą serię, nie przerywa rozmów, AGENTS.md) +
           `rest/monthly-abandon-rate-controller.ts` (zod) +
           trasa `GET /api/v1/reports/monthly-abandon-rate` w `RestServer`/`Application`;
           6 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 zakres from/to z
           GROUP BY month + 1 brak filtrów + walidacja 400 + best-effort przy awarii bazy); live na
           żywym Asterisku: SKIP — nie zaliczone. Łącznie 360/360 zielone.

 - [x] Dzienny podział statystyki raportów (iteracja 47): `validation.ts`
         (`dailyReportQuerySchema`; `queue`/`from`/`to` opcjonalne) +
         `rest/daily-report-query-service.ts` (tylko odczyt: `queue_call_reports JOIN queues`,
         `GROUP BY occurred_at::date` — szeregowy podział dzienny answered/abandoned/other;
         komplementuje zbiorczą statystykę `GET /api/v1/reports/summary`; best-effort — błąd
         zapytania zwraca pustą listę, nie przerywa rozmów, AGENTS.md) +
         `rest/daily-report-controller.ts` (zod) +
         trasa `GET /api/v1/reports/daily` w `RestServer`/`Application`;
         5 testów (1 HTTP przez prawdziwy serwer + 1 SQL/parametryzacja + 1 brak filtrów + walidacja 400 +
         best-effort przy awarii bazy); live na żywym Asterisku: SKIP — nie zaliczone.
         Łącznie 274/274 zielone.

### Etap 2 — Backend NestJS (API + AMI) 🔄
- [x] Client AMI (reconnect z backoffem, idempotencja eventów — UNIQUE na event_id w PG)
  - [x] Parser ramek AMI + klient TCP (login, reconnect, reconnect pending timer)
  - [x] Store eventów z idempotencją przez UNIQUE (event_name, unique_id) — `infrastructure/db/migrations/001_asterisk_events.sql`
  - [x] Testy jednostkowe parsera + klienta (fake AMI server) — 8/8 zielone
  - [x] Weryfikacja end-to-end przez docker exec (login AMI accepted); z hosta skrypt `infrastructure/scripts/run-ami-integration.sh` zwraca SKIP (sieć sandboxa blokuje 5038) — nie zaliczane jako fail
- [x] REST: GET /api/v1/events (filtry event/channel/from/to/limit, walidacja zod) — 4 testy HTTP jednostkowe zielone
- [x] REST: GET /api/v1/queues (filtry name/strategy, kontroler transport-only, migracja 002 `queues`/`queue_members`) — 3 testy (1 przez prawdziwy serwer HTTP)
- [x] REST: raporty kolejek `GET /api/v1/reports/queues` (agregacja answered/abandoned/other,
      filtry queue/from/to/outcome; migracja `003_queue_call_reports.sql`) — 4 testy (1 przez prawdziwy serwer HTTP),
      weryfikacja na prawdziwym PG: INSERT + SELECT zwraca poprawne agregaty
- [x] Socket.IO: stan połączeń w czasie rzeczywistym (`src/realtime/`: `call-state.ts` — czysta
      normalizacja zdarzeń AMI do kontraktu `CallStateEvent`, `realtime-service.ts` — pub/sub z
      odkupowaniem subskrypcji, `socket-io-gateway.ts` — transport tylko; 4 testy, w tym przez
      prawdziwego servera Socket.IO na localhost; end-to-end z żywym AMI: SKIP — sieć sandboxa blokuje 5038)

### Etap 3 — Frontend (panel agenta/kierownika) 🔄
- [x] Panel agenta: `apps/frontend` — serwer HTTP (tylko transport) serwujący HTML
      (`renderAgentPanel`), provider zdarzeń wstrzykiwany (czysta funkcja renderu, testowalna);
      4 testy (render + 2 przez prawdziwy serwer HTTP), end-to-end zweryfikowany na prawdziwym PG
      (render HTML zawiera faktyczne zdarzenie DIAL_START z `asterisk_events`)
- [x] Kompozycja aplikacji (composition root) `apps/backend/src/app/` — jeden serwer HTTP spina
      AmiClient → (idempotentny zapis PG) → RealtimeService → Socket.IO `call-state` → panel;
      wyjątki zapisu/renderu gaszone, więc awaria bazy/frontend nie przerywa rozmów (AGENTS.md).
      2 testy integracyjne (start serwuje panel + REST + bundle; stop() idempotentny).
### Etap 4 — agent workers + BullMQ (raporty, webhooki CRM) 🔄
- [x] Derivacja raportów kolejek (`src/reports/queue-report-deriver.ts`): czysta funkcja `DialEnd` →
      `{queueName, outcome, sourceId, occurredAt}`; ANSWERED→answered, ORIGINATE_CANCEL→abandoned,
      inne→other; brak nagłówka `Queue` → brak wiersza. Deterministyczna (edge-triggered AMI).
- [x] Zapis raportów (`src/reports/queue-report-writer.ts`): idempotentny INSERT do `queue_call_reports`
      przez unikalny klucz (queue_id, source_unique_id) + ON CONFLICT DO NOTHING; zwraca
      inserted/duplicate/unknown_queue. Migracja `004_queue_call_reports_source.sql` (kolumna + indeks)
      zaaplikowana do działającej bazy. Weryfikacja end-to-end na prawdziwym PG: 3 symulowane DialEnd
      → poprawne agregaty, powtórka → duplicate (brak duplikatu wiersza).
- [x] Wpięcie w potok zdarzeń (`app/application.ts`): każdy `DialEnd` próbuje zapisać wiersz raportu;
      wyjątek gaszony, więc awaria zapisu nie przerywa rozmów (AGENTS.md). 10 testów jednostkowych
      (7 deriver + 3 writer z fake pool).
- [x] Kolejki BullMQ + webhooki CRM (`apps/job-worker`): osobny proces czyta `asterisk_events` (id > watermark),
      klasyfikuje DialEnd (`queue-event-classifier.ts`), wysyła best-effort webhook CRM (`crm-webhook-dispatcher.ts`)
      i enqueue do kolejki BullMQ `queue-events` (`queue-adapter.ts`). Wyjątki gaszone — awaria CRM/Redis nie
      przerywa potoku (AGENTS.md). Watermark = max(id) gwarantuje brak duplikatów przy restarcie.
      19 testów jednostkowych (fake pool/queue), wszystkie zielone. Weryfikacja end-to-end na żywej infra
      (PG + Redis + serwer przechwytujący webhooki): DialEnd → webhook HTTP 204 + job w Redis; żywe AMI: SKIP.
### Etap 5 — Monitoring (Prometheus/Grafana/Loki) + panel kierownika + testy SIPp/end-to-end 🔄
- [x] Rejestr metryk `apps/backend/src/monitoring/metrics-registry.ts`: czysty counter registry
      (rejestracja + accumulators + render w formacie ekspozycji Prometheus, etykiety sortowane).
      6 testów jednostkowych; `GET /metrics` w Application zwraca `text/plain; version=0.0.4`.
      1 test integracyjny (HTTP). Potok zdarzeń zwiększa liczniki: `asterisk_events_received_total{event}`,
      `asterisk_events_saved_total{event}`, `queue_reports_derived_total{outcome}`.
- [x] Panel kierownika (supervisor view) `apps/backend/src/app/supervisor-panel.ts`: czysty render HTML
      (tabela `#queue-stats`: kolumny Odebrane/Porzucone/Inne/Razem, escapowanie nazw kolejek);
      trasa `GET /supervisor` w Application — agregacja answered/abandoned/other per kolejka
      z `queue_call_reports`, wyjątek gaszony (degradacja, AGENTS.md). 4 testy jednostkowe + 1 integracyjny HTTP;
      weryfikacja end-to-end na prawdziwym PG: GET /supervisor → 200 + nazwa kolejki w HTML.
- [x] Grafana (dashboardy) + Loki (logi) — konfiguracja kontenerów: `infrastructure/monitoring/`
      (loki/config.yml, grafana provisioning datasource+dashboard JSON); w docker-compose pod profilem
      `monitoring` (domyślny start nietknięty — awaria monitoringu nie przerywa rozmów).
      Uwaga: w tym środowisku pull obrazów z Docker Hub zablokowany → runtime Grafana/Loki = SKIP (nie zaliczone).
      Kod wysyłki logów: `apps/backend/src/monitoring/loki-payload.ts` (czysty builder payloadu Loki, 4 testy).

## Status markerów
- ✅ done | 🔄 in progress | ⏳ pending