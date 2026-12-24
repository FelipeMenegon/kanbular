import { Component, ElementRef, afterRenderEffect, inject, input, output } from '@angular/core';
import { BoardColumn } from '../../../../shared/models/project';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { reducedMotion } from '../kanban/board-pager';

export interface ColumnTab {
  column: BoardColumn;
  count: number;
  blocked: boolean; // só visualizo
}

// As colunas do quadro em abas, só no celular: mostra quantas existem, em qual a
// pessoa está, e tocar numa vai direto pra ela. Durante o arraste cada aba vira um
// lugar pra soltar a task (quem confere o dedo é o Kanban, com o keyAt).
@Component({
  selector: 'app-column-tabs',
  imports: [TranslatePipe],
  template: `
    <nav i18n-aria-label aria-label="Colunas do quadro" [class.dropping]="dropping()">
      @for (tab of tabs(); track tab.column.key) {
        <button
          type="button"
          class="tab"
          [attr.data-key]="tab.column.key"
          [class.over]="over() === tab.column.key"
          [class.blocked]="tab.blocked"
          [attr.aria-current]="tab.column.key === active() ? 'true' : null"
          (click)="picked.emit(tab.column.key)"
        >
          @if (tab.blocked) {
            <span class="material-symbols-outlined" aria-hidden="true">lock</span>
          }
          <span class="name">{{ tab.column.name }}</span>
          <span class="count">{{ tab.count }}</span>
        </button>
      }
      @if (canAdd()) {
        <button type="button" class="tab add" (click)="added.emit()">
          <span class="material-symbols-outlined" aria-hidden="true">add</span>
          {{ 'Coluna' | t }}
        </button>
      }
    </nav>
  `,
  styleUrl: './column-tabs.scss',
})
export class ColumnTabs {
  readonly tabs = input.required<ColumnTab[]>();
  readonly active = input<string | null>(null);
  readonly canAdd = input(false);

  // arrastando uma task, e a aba que está debaixo do dedo
  readonly dropping = input(false);
  readonly over = input<string | null>(null);

  readonly picked = output<string>();
  readonly added = output<void>();

  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    // a aba da coluna aberta fica no meio da faixa, com as vizinhas aparecendo
    afterRenderEffect(() => {
      const key = this.active();
      this.tabs();
      const strip = this.host.firstElementChild;
      const tab = this.buttons().find((button) => button.dataset['key'] === key);
      if (!strip || !tab) return;
      const left = tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2;
      strip.scrollTo?.({ left, behavior: reducedMotion() ? 'auto' : 'smooth' });
    });
  }

  // a coluna da aba que está neste ponto da tela (null = nenhuma)
  keyAt(x: number, y: number): string | null {
    const tab = this.buttons().find((button) => {
      const { left, right, top, bottom } = button.getBoundingClientRect();
      return x >= left && x <= right && y >= top - 10 && y <= bottom + 6;
    });
    return tab?.dataset['key'] ?? null;
  }

  private buttons() {
    return Array.from(this.host.querySelectorAll<HTMLButtonElement>('button[data-key]'));
  }
}
