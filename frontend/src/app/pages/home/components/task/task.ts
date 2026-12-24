import { Component, Input, input, output } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { ProjectPerson } from '../../../../shared/models/project';
import { Task } from '../../../../shared/models/task';
import { TaskBusy } from '../../../../shared/services/board.service';
import { plainDescription } from '../../../../shared/utils/description';
import { labelColor } from '../../../../shared/utils/task-details';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { language, locale, t } from '../../../../shared/i18n/translate';

const SHORT_DATE = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit' });
const FULL_DATE = new Intl.DateTimeFormat(locale, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: language === 'pt-BR' ? '2-digit' : 'numeric',
  minute: '2-digit',
});

@Component({
  imports: [Avatar, TranslatePipe],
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

  // celular: mostra o botão "Mover", pra trocar de coluna sem arrastar
  readonly movable = input(false);
  readonly moveAsked = output<void>();

  readonly labelColor = labelColor;

  get checked() {
    return this.task.checklist.filter((item) => item.done).length;
  }

  // "23/12", e com o ano e a hora ao passar o mouse
  get createdAt() {
    const date = this.task.createdAt;
    return { short: SHORT_DATE.format(date), full: FULL_DATE.format(date) };
  }

  // sem as imagens coladas ([[img:ID]]): no card só aparece o texto
  get description() {
    return plainDescription(this.task.description);
  }

  priorityLabels: Record<string, string> = {
    low: t('Baixa'),
    medium: t('Média'),
    high: t('Alta')
  };
}

