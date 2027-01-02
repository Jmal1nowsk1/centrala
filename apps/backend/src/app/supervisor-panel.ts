/**
 * Panel kierownika (supervisor view) — Etap 5 w roadmapie.
 *
 * Czysty render HTML: przyjmuje zagregowane statystyki kolejek
 * (per kolejka: liczby answered/abandoned/other) i renderuje je do HTML.
 * Bez I/O — zgodnie z AGENTS.md awaria renderu nigdy nie przerywa rozmów;
 * logika zapytań siedzi w warstwie danych, nie tutaj.
 */

export interface QueueStatsRow {
  queueName: string;
  answered: number;
  abandoned: number;
  other: number;
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Renderuje wiersz tabeli statystyk kolejki (czysta funkcja — bez efektów ubocznych). */
export function renderSupervisorRow(row: QueueStatsRow): string {
  const total = row.answered + row.abandoned + row.other;
  return (
    '<tr>' +
    '<td>' + esc(row.queueName) + '</td>' +
    '<td>' + row.answered + '</td>' +
    '<td>' + row.abandoned + '</td>' +
    '<td>' + row.other + '</td>' +
    '<td>' + total + '</td>' +
    '</tr>'
  );
}

/**
 * Strona panelu kierownika: tabelka statystyk per kolejka (answered/abandoned/other).
 * Ten sam kontrakt HTML co panel agenta — client socket.io może doklejać wiersze `supervisor-stats`.
 */
export function renderSupervisorPanel(rows: QueueStatsRow[]): string {
  const body = rows.map(renderSupervisorRow).join('\n      ');
  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <title>Panel kierownika — Call Center</title>
</head>
<body>
  <h1>Panel kierownika</h1>
  <table id="queue-stats">
    <thead>
      <tr><th>Kolejka</th><th>Odebrane</th><th>Porzucone</th><th>Inne</th><th>Razem</th></tr>
    </thead>
    <tbody id="queue-stats-body">
${body}
    </tbody>
  </table>
  <div id="supervisor-live" aria-live="polite"></div>
  <script src="/socket.io/socket.io.js"></script>
  <script>
    (function () {
      var socket = io();
      var status = document.getElementById('supervisor-live');
      var tbody = document.getElementById('queue-stats-body');
      socket.on('connect', function () { status.textContent = 'live'; });
      socket.on('disconnect', function () { status.textContent = 'offline'; });
      socket.on('supervisor-stats', function (row) {
        if (!row || typeof row.queueName !== 'string') return;
        var tr = document.createElement('tr');
        tr.innerHTML =
          '<td>' + String(row.queueName).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</td>' +
          '<td>' + Number(row.answered || 0) + '</td>' +
          '<td>' + Number(row.abandoned || 0) + '</td>' +
          '<td>' + Number(row.other || 0) + '</td>' +
          '<td>' + (Number(row.answered || 0) + Number(row.abandoned || 0) + Number(row.other || 0)) + '</td>';
        tbody.appendChild(tr);
      });
    })();
  </script>
</body>
</html>`;
}