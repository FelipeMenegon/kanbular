import { Component, Input, inject } from '@angular/core';
import { ThemeService } from '../../../../shared/services/theme.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { Task } from '../../../../shared/models/task';
import { DatePipe } from '@angular/common';
import { plainDescription } from '../../../../shared/utils/description';

@Component({
  imports: [DatePipe],
  selector: 'app-task',
  styleUrl: './task.scss',
  templateUrl: './task.html',
})
export class TaskComponent {

  @Input() task!: Task;

  // opção "Cor da coluna nas tarefas" (Configurações > Aparência)
  protected readonly theme = inject(ThemeService);

  // cor da coluna da task (a linha da direita)
  protected readonly projects = inject(ProjectService);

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

