import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { TaskService } from '../../../shared/services/task.service';
import { ThemeService } from '../../../shared/services/theme.service';
import { MenuService } from '../../../shared/services/menu.service';
import { ProjectService } from '../../../shared/services/project.service';
import { Search } from '../search/search';
import { Notifications } from '../notifications/notifications';
import { AccountMenu } from '../account-menu/account-menu';
import { ThemeIcon } from '../../../shared/components/theme-icon/theme-icon';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

@Component({
  imports: [RouterLink, Search, Notifications, AccountMenu, ThemeIcon, TranslatePipe],
  selector: 'app-header',
  styleUrl: './header.scss',
  templateUrl: './header.html',
})
export class Header {
  public taskService = inject(TaskService);
  public theme = inject(ThemeService);
  public menu = inject(MenuService);
  public projects = inject(ProjectService);

  private router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly onProjectsPage = computed(() => this.url().startsWith('/my-projects'));

  // o que o botão de criar faz nesta página; null = o botão some
  readonly create = computed<{ label: string; run: () => void } | null>(() => {
    const path = this.url().split(/[?#]/)[0];

    // settings e estatísticas não criam nada, e o editor já é a criação
    if (/^\/(settings|statistics)/.test(path)) return null;
    if (/^\/marketplace\/(new|\d+\/edit)$/.test(path)) return null;

    if (path.startsWith('/my-projects')) {
      return { label: t('Novo Projeto'), run: () => this.projects.openCreate() };
    }
    if (path.startsWith('/marketplace')) {
      return { label: t('Novo Template'), run: () => this.router.navigateByUrl('/marketplace/new') };
    }
    // cópia de um template que não deixa criar tarefas
    if (this.projects.active()?.tasksLocked) return null;
    return { label: t('Nova Tarefa'), run: () => this.taskService.openModal() };
  });
}
