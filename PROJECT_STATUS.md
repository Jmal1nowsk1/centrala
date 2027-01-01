# PROJECT_STATUS — stan na 2027-01-01 (iteracja 5)

## Zrobione (zweryfikowane)
- Struktura katalogów monorepo (apps/, packages/, infrastructure/, docs/, tests/).
- README.md, AGENTS.md.
- Inicjalizowane lokalne repo git (commit `5be2c3e`: struktura + docs; bez push — bez zgody).
- Konfiguracja Asterisk dla Etapu 1:
  - `infrastructure/asterisk/pjsip.conf` — endpointy 101/102, transport UDP 5060, echo/direct dialplan refs.
  - `infrastructure/asterisk/extensions.conf` — 500=echo, 600=kolejka (app_queue), 101/102 direct.
  - `infrastructure/asterisk/queues.conf` — kolejka `callcenter-queue`, strategy=ringall, timeout=15.
  - `infrastructure/asterisk/Dockerfile` — build ze źródła GitHub archive 22.8.2 (obraz Docker Hub offline; źródło zwraca 200).
  - `docker-compose.yml` — asterisk + postgres 16 + redis 7.
- Build obrazu `centrala/asterisk:22.8.2` zakończony; kontener `cc-asterisk` działa.
- Runtime zweryfikowany: `core show version` = Asterisk 22.8.2; `dialplan show` wymienia trasy 500/600/101/102; moduł `res_queue` załadowany; endpointy PJSIP parsują się bez błędów.
- Test echo 500 przez `channel originate ... application Echo`: 2 kanały Local/500 w stanie Up w Echo() — dialplan + app echo działają.
- Test SIP end-to-end (sipp jako UAC, wywołanie do 500): INVITE → 180 → 183 → 200 → ACK → BYE → 200 (sipp scenariusz `tests/sipp/uac_basic.xml`; `[auto_media_port]` usunięty — słownik sipp go nie zna; recv 180 obowiązkowy; BYE w CDATA).
- Test kolejki 600 przez sipp: INVITE → 180/183 → 200 → ACK → BYE → 200 — app_queue wykonał się end-to-end.
- Sprzątanie kanałów testowych po każdej iteracji (core show channels = 0).
- Etap 2 (klient AMI): `apps/backend/src/ami/` — parser ramek AMI, klient TCP z reconnectem i
  backoffem, zapis idempotentny (UNIQUE na event_name + unique_id), migracja
  `infrastructure/db/migrations/001_asterisk_events.sql`; 8/8 testów jednostkowych zielone;
  login AMI zweryfikowany end-to-end przez `docker exec cc-asterisk` (Authentication accepted).
- Etap 2 (REST, iteracja 5): warstwa HTTP `apps/backend/src/rest/` — walidacja zod (`validation.ts`),
  logika zapytań (`events-query-service.ts`, filtry event/channel/from/to/limit), kontroler
  = tylko transport (`events-controller.ts`), serwer HTTP (`server.ts`, GET /api/v1/events).
  12/12 testów zielone (w tym 4 REST: walidacja 400, SQL filtry, 2 przez prawdziwy serwer HTTP z fetch).

## W toku
- Etap 2 (Socket.IO + endpointy koleje/raporty) — nie ruszony; klient AMI i REST /events gotowe.

## Oczekujące (kolejne kroki)
- Rejestracja softphone'ów (PJSIP 101/102) i test połączenia 101→102 (wymaga klienta SIP z auth).
- Weryfikacja RTP (audio dwukierunkowe) — wymaga klienta SIP; osobny test.
- Backend NestJS, frontend, workers — nie zaczęte.

## Znane ograniczenia środowiska
- Docker Hub: pull obrazów beyond-library (andric/asterisk, tonokia/asterisk) zwraca pull access denied; `library/alpine` pull działa. Dlatego Asterisk budowany z źródła (GitHub archive zwraca 200).
- Sipp 3.7.2 nie zna słowa kluczowego `[auto_media_port]` w scenariuszach XML; scenariusze pisane ręcznie nie mogą go używać.
- `queues.conf` emituje łagodny warning o nieznanych słowach kluczowych (`name`, `autounpause`) — nie wpływa na działanie.