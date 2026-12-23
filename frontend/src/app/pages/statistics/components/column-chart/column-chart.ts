import { Component, computed, input, signal } from '@angular/core';
import { formatNumber } from '../../stats';
import {
  ChartSeries,
  columnPath,
  niceScale,
  observeWidth,
  visibleLabelIndexes,
} from '../chart-utils';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';

const MARGIN = { top: 16, right: 8, bottom: 28, left: 34 };
const AVERAGE_GUTTER = 50;
const BAR_GAP = 2; // espaço entre as colunas de um mesmo grupo
const MAX_BAR = 24;

// Colunas por período (uma ou mais séries lado a lado), com linha de média
// opcional. Passar o mouse (ou as setas, com o gráfico em foco) mostra todas
// as séries daquele período num tooltip.
@Component({
  selector: 'app-column-chart',
  imports: [TranslatePipe],
  templateUrl: './column-chart.html',
  styleUrl: './column-chart.scss',
})
export class ColumnChart {
  readonly labels = input.required<string[]>(); // eixo X
  readonly titles = input.required<string[]>(); // tooltip
  readonly series = input.required<ChartSeries[]>();
  readonly partial = input<boolean[]>([]); // período ainda em andamento: coluna mais clara
  readonly average = input<{ value: number; label: string } | null>(null);
  readonly height = input(220);
  readonly ariaLabel = input.required<string>();

  protected readonly width = observeWidth();
  protected readonly hovered = signal<number | null>(null);
  protected readonly margin = MARGIN;
  protected readonly format = formatNumber;

  protected readonly chart = computed(() => {
    const width = this.width();
    if (width <= 0) return null;

    const height = this.height();
    const labels = this.labels();
    const series = this.series();
    const average = this.average();

    // com linha de média, o rótulo dela fica numa faixa à direita, fora das colunas
    const right = average ? AVERAGE_GUTTER : MARGIN.right;
    const plotWidth = width - MARGIN.left - right;
    const plotHeight = height - MARGIN.top - MARGIN.bottom;
    const count = labels.length;
    const band = plotWidth / Math.max(1, count);

    const maxValue = Math.max(0, ...series.flatMap((s) => s.values), average?.value ?? 0);
    const scale = niceScale(maxValue);
    const y = (value: number) => MARGIN.top + plotHeight - (value / scale.max) * plotHeight;

    const k = series.length;
    const barWidth = Math.max(2, Math.min(MAX_BAR, (band * 0.7 - BAR_GAP * (k - 1)) / k));
    const groupWidth = barWidth * k + BAR_GAP * (k - 1);
    const shownLabels = visibleLabelIndexes(count, plotWidth);

    const groups = labels.map((label, i) => {
      const center = MARGIN.left + band * (i + 0.5);
      const left = center - groupWidth / 2;
      return {
        label,
        title: this.titles()[i] ?? label,
        center,
        bandX: MARGIN.left + band * i,
        partial: this.partial()[i] ?? false,
        showLabel: shownLabels.has(i),
        bars: series.map((s, j) => {
          const value = s.values[i] ?? 0;
          const top = y(value);
          return {
            key: s.key,
            color: s.color,
            path: columnPath(left + j * (barWidth + BAR_GAP), top, barWidth, y(0) - top),
          };
        }),
        values: series.map((s) => ({ name: s.name, color: s.color, value: s.values[i] ?? 0 })),
        // tooltip do lado com mais espaço
        tipLeft: center > width / 2 ? left - 10 : left + groupWidth + 10,
        tipFlip: center > width / 2,
      };
    });

    return {
      width,
      height,
      band,
      plotRight: width - right,
      baseline: y(0),
      ticks: scale.ticks.map((value) => ({ value, y: y(value) })),
      groups,
      average: average ? { ...average, y: y(average.value) } : null,
    };
  });

  protected readonly active = computed(() => {
    const index = this.hovered();
    return index === null ? null : (this.chart()?.groups[index] ?? null);
  });

  onKeydown(event: KeyboardEvent) {
    const count = this.labels().length;
    if (!count) return;

    const current = this.hovered() ?? count - 1;
    const next =
      event.key === 'ArrowLeft'
        ? Math.max(0, current - 1)
        : event.key === 'ArrowRight'
          ? Math.min(count - 1, current + 1)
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
    if (this.hovered() === null) this.hovered.set(this.labels().length - 1);
  }
}
