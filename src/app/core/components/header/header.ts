import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { AccountService } from '../../../shared/services/account.service';
import { TaskService } from '../../../shared/services/task.service';
import { ThemeService } from '../../../shared/services/theme.service';
import { MenuService } from '../../../shared/services/menu.service';
import { ProjectService } from '../../../shared/services/project.service';
import { Search } from '../search/search';
import { Notifications } from '../notifications/notifications';

@Component({
  imports: [Search, Notifications, RouterLink, Avatar],
  selector: 'app-header',
  styleUrl: './header.scss',
  templateUrl: './header.html',
})
export class Header {
  public taskService = inject(TaskService);
  public theme = inject(ThemeService);
  public menu = inject(MenuService);
  public projects = inject(ProjectService);
  public account = inject(AccountService);

  private router = inject(Router);

  readonly onProjectsPage = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.isProjectsUrl()),
    ),
    { initialValue: this.isProjectsUrl() },
  );

  private isProjectsUrl() {
    return this.router.url.startsWith('/my-projects');
  }
}
