import { Component, computed, input, signal } from '@angular/core';
import { formatDayMonth, formatNumber } from '../../stats';
import { ChartSeries, niceScale, observeWidth } from '../chart-utils';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { t } from '../../../../shared/i18n/translate';

const MARGIN = { top: 12, right: 12, bottom: 28, left: 34 };
const X_TICKS = 6;

// Áreas empilhadas ao longo do tempo (fluxo acumulado). A primeira série fica
// embaixo. Uma linha vertical segue o mouse e mostra todas as camadas do dia.
@Component({
  selector: 'app-flow-chart',
  imports: [TranslatePipe],
  templateUrl: './flow-chart.html',
  styleUrl: './flow-chart.scss',
})
export class FlowChart {
  readonly dates = input.required<Date[]>();
  readonly series = input.required<ChartSeries[]>(); // de baixo pra cima
  readonly height = input(260);
  readonly ariaLabel = input.required<string>();

  protected readonly width = observeWidth();
  protected readonly hovered = signal<number | null>(null);
  protected readonly margin = MARGIN;
  protected readonly format = formatNumber;

  protected readonly chart = computed(() => {
    const width = this.width();
    const dates = this.dates();
    if (width <= 0 || !dates.length) return null;

    const height = this.height();
    const series = this.series();
    const plotWidth = width - MARGIN.left - MARGIN.right;
    const plotHeight = height - MARGIN.top - MARGIN.bottom;
    const count = dates.length;

    // topo acumulado de cada camada em cada ponto
    const tops: number[][] = [];
    let running = dates.map(() => 0);
    for (const s of series) {
      running = running.map((value, i) => value + (s.values[i] ?? 0));
      tops.push(running);
    }
    const totals = running;

    const scale = niceScale(Math.max(0, ...totals));
    const x = (i: number) =>
      MARGIN.left + (count === 1 ? plotWidth / 2 : (i / (count - 1)) * plotWidth);
    const y = (value: number) => MARGIN.top + plotHeight - (value / scale.max) * plotHeight;

    const layers = series.map((s, layer) => {
      const top = tops[layer];
      const bottom = layer === 0 ? dates.map(() => 0) : tops[layer - 1];
      const upper = top.map((v, i) => `${x(i)},${y(v)}`);
      const lower = bottom.map((v, i) => `${x(i)},${y(v)}`).reverse();
      return {
        key: s.key,
        color: s.color,
        empty: s.values.every((v) => !v),
        area: `M${upper.join('L')}L${lower.join('L')}Z`,
        line: `M${upper.join('L')}`,
      };
    });

    const tickIndexes = new Set<number>();
    const tickCount = Math.min(count, Math.max(2, Math.floor(plotWidth / 90)), X_TICKS);
    for (let t = 0; t < tickCount; t++) {
      tickIndexes.add(Math.round((t / Math.max(1, tickCount - 1)) * (count - 1)));
    }

    return {
      width,
      height,
      plotRight: width - MARGIN.right,
      baseline: y(0),
      ticks: scale.ticks.map((value) => ({ value, y: y(value) })),
      xTicks: [...tickIndexes].map((i) => ({
        x: x(i),
        label: formatDayMonth(dates[i]),
        anchor: i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle',
      })),
      layers,
      points: dates.map((date, i) => ({
        x: x(i),
        title: i === count - 1 ? t('Hoje, {date}', { date: formatDayMonth(date) }) : formatDayMonth(date),
        total: totals[i],
        // de cima pra baixo, na mesma ordem em que as camadas aparecem
        rows: series
          .map((s, layer) => ({
            name: s.name,
            color: s.color,
            value: s.values[i] ?? 0,
            y: y(tops[layer][i]),
          }))
          .reverse(),
        tipFlip: x(i) > width / 2,
      })),
      step: plotWidth / Math.max(1, count - 1),
    };
  });

  protected readonly active = computed(() => {
    const index = this.hovered();
    return index === null ? null : (this.chart()?.points[index] ?? null);
  });

  onPointerMove(event: PointerEvent) {
    const chart = this.chart();
    if (!chart) return;
    const svg = event.currentTarget as SVGElement;
    const offsetX = event.clientX - svg.getBoundingClientRect().left;
    const index = Math.round((offsetX - MARGIN.left) / chart.step);
    this.hovered.set(Math.max(0, Math.min(chart.points.length - 1, index)));
  }

  onKeydown(event: KeyboardEvent) {
    const count = this.dates().length;
    if (!count) return;

    // em períodos longos, Shift + seta anda uma semana
    const jump = event.shiftKey ? 7 : 1;
    const current = this.hovered() ?? count - 1;
    const next =
      event.key === 'ArrowLeft'
        ? Math.max(0, current - jump)
        : event.key === 'ArrowRight'
          ? Math.min(count - 1, current + jump)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? count - 1
              : null;

    if (next === null) return;
    event.preventDefault();
    this.hovered.set(next);
  }

  onFocus() {
    if (this.hovered() === null) this.hovered.set(this.dates().length - 1);
  }
}
