import { Component, computed, input } from '@angular/core';
import { PRIORITIES, TemplateTask } from '../../../../shared/models/template';

// O conteúdo de uma tarefa de template, no desenho do card do quadro (task.scss).
// Quem usa decide o que acontece no clique.
@Component({
  selector: 'app-template-task',
  template: `
    <span class="priority" [class]="task().priority"><i></i>{{ priority() }}</span>
    <strong>{{ task().title }}</strong>
    @if (task().description) {
      <span class="description" [class.full]="expanded()">{{ task().description }}</span>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;

      padding: 16px;
      box-sizing: border-box;

      text-align: left;
      color: var(--text);
      background-color: var(--card);
      border: 1px solid var(--border);
      border-radius: 10px;
      box-shadow: var(--shadow-sm);
    }

    strong {
      font-size: 14px;
      font-weight: 600;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }

    .description {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;

      font-size: 13px;
      line-height: 1.45;
      color: var(--text-muted);
      overflow-wrap: anywhere;

      &.full {
        display: block;
        white-space: pre-line;
      }
    }

    .priority {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;

      font-size: 11px;
      font-weight: 600;
      border-radius: 999px;

      i {
        width: 6px;
        height: 6px;
        background-color: currentColor;
        border-radius: 50%;
      }

      &.high {
        color: var(--high);
        background-color: var(--high-bg);
      }

      &.medium {
        color: var(--medium);
        background-color: var(--medium-bg);
      }

      &.low {
        color: var(--low);
        background-color: var(--low-bg);
      }
    }
  `,
})
export class TemplateTaskComponent {
  readonly task = input.required<TemplateTask>();
  readonly expanded = input(false); // mostra a descrição inteira

  protected readonly priority = computed(
    () => PRIORITIES.find((p) => p.value === this.task().priority)?.label,
  );
}
