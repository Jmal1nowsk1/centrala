#!/usr/bin/env bash
#
# Integracja Etapu 2: klient AMI łączy się z prawdziwym Asteriskiem.
#
# URUCHAMIANIE: wewnątrz tego samego namespace sieci co Asterisk
# (zwykle kontener `cc-asterisk` lub host z network_mode: host).
#
# ZASADA AGENTS.md: nie oznaczaj testu jako zaliczonego bez rzeczywistego wykonania.
# Jeśli AMI jest nieosiągalne (np. izolacja sieci sandboxa), skrypt kończy się
# kodem 2 (SKIP) i to NIE jest traktowane jako failure — tylko jako "czeka na infra".
#
set -uo pipefail

AMI_HOST="${AMI_HOST:-127.0.0.1}"
AMI_PORT="${AMI_PORT:-5038}"
AMI_USER="${AMI_USER:-backend}"
AMI_SECRET="${AMI_SECRET:-changeme}"

# 1. Sprawdź dostępność gniazda AMI.
if ! timeout 3 bash -c "exec 3<>/dev/tcp/${AMI_HOST}/${AMI_PORT}" 2>/dev/null; then
  echo "SKIP: AMI ${AMI_HOST}:${AMI_PORT} nieosiągalne (sieć/infra) — nie zaliczam jako fail."
  exit 2
fi

# 2. Odczyj banner (potwierdzenie, że to AMI).
BANNER=$(timeout 3 bash -c "exec 3<>/dev/tcp/${AMI_HOST}/${AMI_PORT}; head -c 64 <&3" 2>/dev/null || true)
if [[ "$BANNER" != *"Call Manager"* ]]; then
  echo "FAIL: oczekiwano banneru AMI, otrzymano: ${BANNER:-<pusto>}"
  exit 1
fi

# 3. Login + odczyt zdarzenia.
exec 3<>"/dev/tcp/${AMI_HOST}/${AMI_PORT}"
printf 'Action: Login\r\nUsername: %s\r\nSecret: %s\r\n\r\n' "$AMI_USER" "$AMI_SECRET" >&3
LOGIN_RESP=$(timeout 3 head -c 200 <&3 || true)
exec 3>&-

if [[ "$LOGIN_RESP" == *"Authentication accepted"* ]]; then
  echo "PASS: AMI login end-to-end (${AMI_USER}@${AMI_HOST}:${AMI_PORT})"
  exit 0
else
  echo "FAIL: login odrzucony: ${LOGIN_RESP}"
  exit 1
fi