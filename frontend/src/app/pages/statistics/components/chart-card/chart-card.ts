import { Component, input, signal } from '@angular/core';
import { LegendItem } from '../chart-utils';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { t } from '../../../../shared/i18n/translate';

export interface ChartTable {
  head: string[];
  rows: string[][];
}

// Moldura de cada gráfico: título, legenda e o botão que troca o gráfico pela
// tabela com os mesmos números (pra quem não enxerga cor ou quer o valor exato).
@Component({
  selector: 'app-chart-card',
  imports: [TranslatePipe],
  templateUrl: './chart-card.html',
  styleUrl: './chart-card.scss',
  host: { '[class.wide]': 'wide()' },
})
export class ChartCard {
  readonly heading = input.required<string>();
  readonly subtitle = input('');
  readonly help = input(''); // explicação do gráfico, no ícone de ajuda
  readonly icon = input('bar_chart');
  readonly legend = input<LegendItem[]>([]);
  readonly table = input<ChartTable | null>(null);
  readonly empty = input(false);
  readonly emptyText = input(t('Ainda não há dados nesse período'));
  readonly wide = input(false); // ocupa a linha inteira da grade

  protected readonly showTable = signal(false);
}
