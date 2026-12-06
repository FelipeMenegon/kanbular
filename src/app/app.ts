import { Component, inject, signal } from '@angular/core';
import { Header } from './core/components/header/header';
import { MenuBar } from './core/components/menu-bar/menu-bar';
import { Kanban } from './pages/home/components/kanban/kanban';
import { ToastContainer } from './core/components/toast/toast';
import { BoardLoader } from './core/components/board-loader/board-loader';
import { TaskService } from './shared/services/task.service';

@Component({
  imports: [Header, MenuBar, Kanban, ToastContainer, BoardLoader],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('kanbular');
  protected readonly taskService = inject(TaskService);
}
