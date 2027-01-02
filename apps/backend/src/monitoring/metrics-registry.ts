/**
 * Rejestr metryk w formacie tekstowym Prometheus.
 *
 * Eksponowany format: https://prometheus.io/docs/instrumenting/exposition_formats/
 *   # HELP <name> <opis>
 *   # TYPE <name> counter|gauge
 *   <name>{label="value"} <liczba>
 *
 * Rejestr jest czysty (brak I/O): inkrementacje są tanie i deterministyczne,
 * więc awaria monitoringu nigdy nie może wpływać na potok telefonii (AGENTS.md).
 */

export type MetricType = 'counter' | 'gauge';

export interface MetricMeta {
  /** Pełna nazwa metryki, np. `asterisk_events_received_total`. */
  name: string;
  /** Opis w linii `# HELP`. */
  help: string;
  /** Typ metryki wg konwencji Prometheus. */
  type: MetricType;
}

export class MetricsRegistry {
  private readonly meta = new Map<string, MetricMeta>();
  private readonly series = new Map<string, Map<string, number>>();

  /** Rejestruje metrykę (nazwa + HELP + TYPE). Ponowna rejestracja tej samej nazwy nadpisuje metadane. */
  register(metric: MetricMeta): void {
    this.meta.set(metric.name, metric);
  }

  /** Zwiększa licznik o `value` (domyślnie 1). Nieznana metryka = no-op (degradacja, nie błąd). */
  increment(name: string, labels: Record<string, string> = {}, value = 1): void {
    if (!this.meta.has(name)) return;
    const key = MetricsRegistry.labelKey(labels);
    let series = this.series.get(name);
    if (series === undefined) {
      series = new Map<string, number>();
      this.series.set(name, series);
    }
    series.set(key, (series.get(key) ?? 0) + value);
  }

  /** Odczyt bieżącej wartości serii (0, gdy brak serii). Używane w testach i kodzie. */
  get(name: string, labels: Record<string, string> = {}): number {
    return this.series.get(name)?.get(MetricsRegistry.labelKey(labels)) ?? 0;
  }

  /** Renderuje pełny tekst ekspozycji (linia po linii, kończona nowlinią). */
  render(): string {
    const lines: string[] = [];
    for (const metric of this.meta.values()) {
      lines.push(`# HELP ${metric.name} ${metric.help}`);
      lines.push(`# TYPE ${metric.name} ${metric.type}`);
      const series = this.series.get(metric.name);
      if (series === undefined) continue;
      for (const [key, value] of series) {
        lines.push(key.length === 0 ? `${metric.name} ${value}` : `${metric.name}{${key}} ${value}`);
      }
    }
    return lines.join('\n') + '\n';
  }

  /** Klucz serii = posortowane pary label="value" (kolejność w renderze jest deterministyczna). */
  private static labelKey(labels: Record<string, string>): string {
    return Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}="${v}"`)
      .join(',');
  }
}