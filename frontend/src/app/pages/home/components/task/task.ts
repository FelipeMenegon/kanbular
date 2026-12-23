import { Component, Input, input } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { ProjectPerson } from '../../../../shared/models/project';
import { Task } from '../../../../shared/models/task';
import { DatePipe } from '@angular/common';
import { TaskBusy } from '../../../../shared/services/board.service';
import { plainDescription } from '../../../../shared/utils/description';
import { labelColor } from '../../../../shared/utils/task-details';

@Component({
  imports: [Avatar, DatePipe],
  selector: 'app-task',
  styleUrl: './task.scss',
  templateUrl: './task.html',
})
export class TaskComponent {

  @Input() task!: Task;

  // outra pessoa mexendo nela agora (contorno na cor da pessoa, com o nome)
  readonly busy = input<TaskBusy | null>(null);
  // outra pessoa acabou de mudar ela: pisca uma vez
  readonly flash = input(false);

  // quem ficou de fazer
  readonly assignee = input<ProjectPerson | null>(null);

  readonly labelColor = labelColor;

  get checked() {
    return this.task.checklist.filter((item) => item.done).length;
  }

  // sem as imagens coladas ([[img:ID]]): no card só aparece o texto
  get description() {
    return plainDescription(this.task.description);
  }

  priorityLabels: Record<string, string> = {
    low: 'Baixa',
    medium: 'Média',
    high: 'Alta'
  };
}

