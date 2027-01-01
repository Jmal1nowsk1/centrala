# syntax=docker/dockerfile:1
# Etap 1: Asterisk 22 zbudowany ze źródeł (Docker Hub obraz OFFLINE — budujemy z źródła GitHub archive).
# Źródło: https://github.com/asterisk/asterisk/archive/refs/tags/22.8.2.tar.gz (HTTP 200, zweryfikowane).
#
# Single-stage: build + install + config w jednym obrazie.
# Reason: --localstatedir installs runtime files under /var/lib/asterisk, so a
# separate final stage copying /usr/share/asterisk fails (dir absent). A single
# stage avoids cross-stage COPY path mismatch and keeps the working tree intact.

FROM debian:bookworm-slim

ARG ASTERISK_VERSION=22.8.2

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential wget ca-certificates pkg-config \
    libncurses-dev libsqlite3-dev libxml2-dev uuid-dev \
    libedit-dev libjansson-dev libssl-dev \
    libjpeg62-turbo libspandsp2 unixodbc libncurses6 socat \
    && rm -rf /var/lib/apt/lists/* \
    && wget -q -O /tmp/asterisk.tar.gz \
       "https://github.com/asterisk/asterisk/archive/refs/tags/${ASTERISK_VERSION}.tar.gz" \
    && tar xzf /tmp/asterisk.tar.gz -C /tmp \
    && cd /tmp/asterisk-${ASTERISK_VERSION} \
    && ./configure --prefix=/usr --localstatedir=/var/lib/asterisk \
    && make -j"$(nproc)" && make install \
    && rm -rf /tmp/asterisk*

COPY infrastructure/asterisk/pjsip.conf /etc/asterisk/pjsip.conf
COPY infrastructure/asterisk/extensions.conf /etc/asterisk/extensions.conf
COPY infrastructure/asterisk/queues.conf /etc/asterisk/queues.conf
COPY infrastructure/asterisk/modules.conf /etc/asterisk/modules.conf

EXPOSE 5060/udp 5060/tcp 10000-10100/udp
CMD ["asterisk", "-f"]
