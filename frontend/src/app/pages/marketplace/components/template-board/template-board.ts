import { Component, input, linkedSignal } from '@angular/core';
import { TemplateColumn, TemplateTask } from '../../../../shared/models/template';
import { TemplateTaskComponent } from '../template-task/template-task';

// O quadro do template, só pra olhar. Clicar numa tarefa com descrição mostra
// ela inteira.
@Component({
  selector: 'app-template-board',
  imports: [TemplateTaskComponent],
  templateUrl: './template-board.html',
  styleUrl: './template-board.scss',
})
export class TemplateBoard {
  readonly columns = input.required<TemplateColumn[]>();

  // outro quadro: começa tudo fechado
  protected readonly expanded = linkedSignal<TemplateColumn[], ReadonlySet<TemplateTask>>({
    source: this.columns,
    computation: () => new Set(),
  });

  protected toggle(task: TemplateTask) {
    this.expanded.update((current) => {
      const next = new Set(current);
      if (!next.delete(task)) next.add(task);
      return next;
    });
  }
}
