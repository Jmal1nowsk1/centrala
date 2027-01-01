# AGENTS.md — zasady pracy nad repozytorium

## Cel

Self-hostowana centrala telefoniczna (PBX) z panelem Call Center.
Asterisk 22 = silnik telefony (SIP/RTP/queues/IVR). Node.js = logika biznesowa.
Zasada nadrzędna: awaria frontendu/backendu/CRM NEVER PRZERYWA trwających rozmów.
Telefonia żyje w Asterisku (dialplan, app_queue, MixMonitor); Node tylko steruje i raportuje.

## Konwencje

- Kod, nazwy klas/metod/tabel: angielski. UI i dokumentacja: polski.
- TypeScript strict; bez `any` w new code; walidacja wejścia na granicach (zod).
- Kontrolery = tylko transport; logika w serwisach; DI (NestJS).
- Zdarzenia AMI są edge-triggered: traktuj jako "may arrive twice / out of order".
  Idempotencja przez unikalny klucz (event_id) w bazie.
- Konfiguracja Asteriska generowana z DB (config_version), nigdy ręcznie w kontenerze.
- Hasła w .env, nigdy w repo.Sekrety operatorów: env per deployment.
- Testy: jednostkowe + integracyjne (SIPp na izolowanym środowisku).
  Nie oznaczaj testu jako zaliczonego bez rzeczywistego wykonania.

## Komendy

- `docker compose up -d` — start środowiska
- `pnpm install` — zależności (corepack: `corepack enable pnpm`)
- `pnpm --filter backend test` — testy jednostkowe backendu
- `psql` w kontenerze postgres dla manualnych inspekcji

## Granice

- Nie zmieniać bez uzasadnienia: silnik PBX (Asterisk), język backendu (TS/NestJS), baza (Postgres).
- Nie używać tagów `latest` w konfiguracji produkcyjnej.
- Nie Execute bez zgody: deploy produkcyjny, zmiany infra produkcyjnej, płatny operator,usuwanie danych usera, push do zdalnego repo.

## Efekt

Po każdej istotnej zmianie: testy -> lint -> typecheck -> build -> update ROADMAP/PROJECT_STATUS/CHANGELOG -> commit lokalny.
