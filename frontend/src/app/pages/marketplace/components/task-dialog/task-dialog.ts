import { Component, OnInit, computed, input, output, signal } from '@angular/core';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { FilterSelect } from '../../../../shared/components/filter-select/filter-select';
import { PRIORITIES, TEMPLATE_LIMITS, TemplateTask } from '../../../../shared/models/template';
import { t } from '../../../../shared/i18n/translate';

// Editar uma tarefa do template. Trocar a coluna por aqui é o caminho de quem
// não arrasta (teclado, leitor de tela).
@Component({
  selector: 'app-task-dialog',
  imports: [Dialog, FilterSelect],
  templateUrl: './task-dialog.html',
  styleUrl: './task-dialog.scss',
})
export class TaskDialog implements OnInit {
  readonly task = input.required<TemplateTask>();
  readonly columnId = input.required<number>();
  readonly columns = input.required<{ id: number; name: string }[]>();

  readonly saved = output<{ task: TemplateTask; columnId: number }>();
  readonly removed = output<void>();
  readonly closed = output<void>();

  protected readonly limits = TEMPLATE_LIMITS;
  protected readonly priorities = PRIORITIES;

  protected readonly title = signal('');
  protected readonly description = signal('');
  protected readonly priority = signal<TemplateTask['priority']>('medium');
  protected readonly column = signal(0);
  protected readonly columnOptions = computed(() =>
    this.columns().map((c) => ({ value: c.id, label: c.name || t('Coluna sem nome') })),
  );

  ngOnInit() {
    const { title, description, priority } = this.task();
    this.title.set(title);
    this.description.set(description);
    this.priority.set(priority);
    this.column.set(this.columnId());
  }

  protected save() {
    const title = this.title().trim();
    if (!title) return;
    this.saved.emit({
      task: { title, description: this.description().trim(), priority: this.priority() },
      columnId: this.column(),
    });
  }
}
