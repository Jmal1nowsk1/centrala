# PROJECT_STATUS — stan na 2027-01-01 (iteracja 6)

## Zrobione (zweryfikowane)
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

## W toku
- Etap 2: raporty koleje (statystyki app_queue: calls/abandoned/answered) + Socket.IO stan połączeń.

## Oczekujące (kolejne kroki)
- Socket.IO: stan połączeń w czasie rzeczywistym.
- Rejestracja softphone'ów (PJSIP 101/102) i test połączenia 101→102 (wymaga klienta SIP z auth).
- Weryfikacja RTP (audio dwukierunkowe) — wymaga klienta SIP; osobny test.
- Backend NestJS, frontend, workers — nie zaczęte.

## Znane ograniczenia środowiska
- Docker Hub pull obrazów beyond-library zwraca pull access denied → Asterisk budowany ze źródła (GitHub archive).
- Sipp 3.7.2 nie zna `[auto_media_port]` w scenariuszach XML.
- Sieć sandboxa blokuje 5038 z hosta → `run-ami-integration.sh` zwraca SKIP (exit 2), nie fail.
