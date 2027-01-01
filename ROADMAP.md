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
- [ ] Weryfikacja RTP (audio dwukierunkowe) — wymaga klienta SIP; osobny test
- [ ] Rejestracja softphone'ów 101/102 i test 101→102 — wymaga klienta SIP z auth

### Etap 2 — Backend NestJS (API + AMI) ⏳
- [ ] Client AMI (reconnect, idempotencja eventów — event_id w PG)
- [ ] REST: endpointy, kolejki, raporty; walidacja zod
- [ ] Socket.IO: stan połączeń w czasie rzeczywistym

### Etap 3 — Frontend (panel agenta/kierownika) ⏳
### Etap 4 — agent workers + BullMQ (raporty, webhooki CRM) ⏳
### Etap 5 — Monitoring (Prometheus/Grafana/Loki) + testy SIPp/end-to-end ⏳

## Status markerów
- ✅ done | 🔄 in progress | ⏳ pending