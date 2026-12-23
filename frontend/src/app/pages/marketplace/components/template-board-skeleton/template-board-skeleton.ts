import { Component } from '@angular/core';

// O quadro enquanto o template carrega: um desenho qualquer, com as mesmas
// colunas e cards do TemplateBoard.
@Component({
  selector: 'app-template-board-skeleton',
  template: `
    <div class="board">
      @for (tasks of columns; track $index) {
        <div class="column">
          <span class="bone heading"></span>
          @for (task of tasks; track $index) {
            <div class="task shimmer">
              <span class="bone round priority"></span>
              <span class="bone"></span>
              <span class="bone"></span>
              <span class="bone short"></span>
            </div>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './template-board-skeleton.scss',
  host: { 'aria-hidden': 'true' },
})
export class TemplateBoardSkeleton {
  // uma lista por coluna, com um item por tarefa
  protected readonly columns = [3, 2, 1, 1].map((tasks) => Array.from({ length: tasks }));
}
