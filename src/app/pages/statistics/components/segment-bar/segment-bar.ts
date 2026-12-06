import { Component, computed, input, signal } from '@angular/core';
import { formatInteger } from '../../stats';
import { observeWidth } from '../chart-utils';

export interface Segment {
  key: string;
  name: string;
  value: number;
  color: string;
  ink: string; // cor do texto em cima do bloco (branco ou quase preto)
}

// largura mínima pro "%" caber dentro do bloco com folga
const MIN_LABEL_WIDTH = 42;
const GAP = 2;

// Um todo dividido em partes (ex.: tasks por coluna): cada parte é um bloco,
// com a porcentagem dentro quando cabe. A legenda embaixo dá nome e quantidade.
@Component({
  selector: 'app-segment-bar',
  templateUrl: './segment-bar.html',
  styleUrl: './segment-bar.scss',
})
export class SegmentBar {
  readonly segments = input.required<Segment[]>();
  readonly ariaLabel = input.required<string>();

  protected readonly width = observeWidth();
  protected readonly hovered = signal<string | null>(null);
  protected readonly format = formatInteger;

  protected readonly parts = computed(() => {
    const segments = this.segments();
    const total = segments.reduce((sum, s) => sum + s.value, 0);
    const visible = segments.filter((s) => s.value > 0);
    const usable = this.width() - GAP * Math.max(0, visible.length - 1);

    return segments.map((s) => {
      const share = total ? s.value / total : 0;
      const percent = Math.round(share * 100);
      return {
        ...s,
        share,
        percent: `${percent}%`,
        showLabel: share * usable >= MIN_LABEL_WIDTH,
        description: `${s.name}: ${formatInteger(s.value)} (${percent}%)`,
      };
    });
  });

  protected readonly active = computed(
    () => this.parts().find((p) => p.key === this.hovered()) ?? null,
  );
}
