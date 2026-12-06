import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { ProjectColor, ProjectStyle } from '../../../../shared/models/project';

export interface BarListItem {
  id: number;
  label: string;
  value: number;
  valueLabel: string; // um número só, na ponta da barra
  color: string;
  detail?: string; // linha pequena abaixo do nome
  swatch?: { color: ProjectColor; style: ProjectStyle }; // capa do projeto
}

// Lista de barras horizontais, uma por linha, todas na mesma base pra dar pra
// comparar. Com [interactive], cada linha vira um botão (ex.: abrir a tarefa).
@Component({
  imports: [NgTemplateOutlet],
  selector: 'app-bar-list',
  templateUrl: './bar-list.html',
  styleUrl: './bar-list.scss',
})
export class BarList {
  readonly items = input.required<BarListItem[]>();
  readonly interactive = input(false);
  readonly ariaLabel = input.required<string>();

  readonly picked = output<BarListItem>();

  protected readonly rows = computed(() => {
    const items = this.items();
    const max = Math.max(1, ...items.map((i) => i.value));
    return items.map((item) => ({ ...item, share: (item.value / max) * 100 }));
  });
}
