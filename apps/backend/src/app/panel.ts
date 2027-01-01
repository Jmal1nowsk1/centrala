import type { CallStateEvent } from '../realtime/call-state.js';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Renderuje wiersz listy (czysta funkcja — bez efektów ubocznych, jak render w apps/frontend). */
export function renderEventRow(event: CallStateEvent): string {
  return (
    '<li data-event="' + esc(event.event) + '">' +
    esc(event.event) +
    (event.caller !== null ? ' od ' + esc(event.caller) : '') +
    (event.channel !== null ? ' kanał ' + esc(event.channel) : '') +
    ' <time>' + esc(event.at) + '</time>' +
    '</li>'
  );
}

/**
 * Strona panelu agenta serwowana przez kompozycję aplikacji (apps/backend/src/app/application.ts).
 * Ten sam kontrakt HTML co apps/frontend (lista #call-events + #live-status), więc klient
 * socket.io (`call-state`) dokleja wiersze bez znajomości szczegółów implementacji.
 */
export function renderPanelPage(events: CallStateEvent[]): string {
  const rows = events.map(renderEventRow).join('\n      ');
  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <title>Panel agenta — Call Center</title>
</head>
<body>
  <h1>Panel agenta</h1>
  <ul id="call-events">
${rows}
  </ul>
  <div id="live-status" aria-live="polite"></div>
  <script src="/socket.io/socket.io.js"></script>
  <script>
    (function () {
      var socket = io();
      var list = document.getElementById('call-events');
      var status = document.getElementById('live-status');
      socket.on('connect', function () { status.textContent = 'live'; });
      socket.on('disconnect', function () { status.textContent = 'offline'; });
      socket.on('call-state', function (state) {
        var li = document.createElement('li');
        li.dataset.event = state.event;
        li.textContent = state.event + (state.caller ? ' od ' + state.caller : '');
        list.appendChild(li);
      });
    })();
  </script>
</body>
</html>`;
}