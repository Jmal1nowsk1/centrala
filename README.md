# Self-hosted Call Center PBX

Self-hostowana centrala telefoniczna dla Call Center (30–40 agentów, skalowalna do 300).

## Stack

- **PBX:** Asterisk 22 (PJSIP),AMIBridge — telephonia przez AMI/ARI
- **Backend:** Node.js 22 + NestJS (TypeScript strict)
- **Frontend:** React + Vite + Tailwind + shadcn/ui
- **Dane:** PostgreSQL (Prisma), Redis (cache + BullMQ)
- **Real-time:** Socket.IO
- **Infrastruktura:** Docker Compose, Prometheus + Grafana + Loki

## Struktura repozytorium

```
apps/
  backend/          # NestJS API + panel administracyjny (API REST)
  frontend/         # React SPA (panel admina, agenta, kierownika, wallboard)
  telephony-worker/ # proces: AMI events, stan połączeń, reconnect
  job-worker/       # BullMQ: raporty, webhooki CRM, retencja, oddzwonienia
packages/
  shared/           # typy, helpery domenowe (E.164, idempotencja)
  database/         # Prisma schema + migracje
  telephony/        # klient AMI/ARI, encje domenowe telefonii
  contracts/        # wspólne kontraty (webhooks, eventy)
  config/           # walidacja konfiguracji (zod)
infrastructure/      # Dockerfile, nginx, monitoring
scripts/            # backup/restore, init
docs/               # architektura, ADR, API, deployment
```

## Uruchomienie (dev)

```bash
cp .env.example .env   # uzpełnij dane operatorów
docker compose up -d
```

Szczegóły w `docs/deployment/`.

## Dokumentacja

- `AGENTS.md` — zasady pracy agenta i konwencje
- `ROADMAP.md` — etapy i statusy
- `PROJECT_STATUS.md` — aktualny stan na dziś
- `docs/adr/` — decyzje architektoniczne
