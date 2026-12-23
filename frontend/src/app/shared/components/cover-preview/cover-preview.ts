import { Component, computed, input } from '@angular/core';
import { ProjectColor, ProjectStyle } from '../../models/project';

// Mini quadro com a cor, o estilo e o nome escolhidos
// (cor de fundo/texto/borda vêm do .project-cover global)
@Component({
  selector: 'app-cover-preview',
  template: `
    <span class="name">{{ name() }}</span>
    <span class="columns">
      @for (height of heights(); track $index) {
        <span [style.height.px]="height"></span>
      }
    </span>
  `,
  host: {
    class: 'project-cover',
    'aria-hidden': 'true',
    '[attr.data-color]': 'color()',
    '[attr.data-style]': 'coverStyle()',
  },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 12px;

      height: 120px;
      padding: 14px 16px;

      border-radius: 12px;
      transition: background 0.25s ease;
    }

    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;

      font-size: 16px;
      font-weight: 700;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
    }

    .columns {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      height: 52px;

      span {
        flex: 1;
        background-color: rgba(255, 255, 255, 0.22);
        border-radius: 6px;
      }
    }

    // no tracejado o fundo é claro: o texto não precisa de sombra e as colunas
    // usam a própria cor
    :host([data-style='dashed']) {
      .name {
        text-shadow: none;
      }

      .columns span {
        background-color: color-mix(in srgb, var(--project-solid) 35%, transparent);
      }
    }
  `,
})
export class CoverPreview {
  readonly name = input.required<string>();
  readonly color = input.required<ProjectColor>();
  readonly coverStyle = input.required<ProjectStyle>();

  // quantas tarefas tem cada coluna; sem isso, um desenho de enfeite
  readonly tasks = input<number[]>();

  protected readonly heights = computed(() => {
    const tasks = this.tasks();
    if (!tasks) return [52, 38, 24];
    const most = Math.max(1, ...tasks);
    return tasks.map((count) => 12 + Math.round((count / most) * 40));
  });
}
