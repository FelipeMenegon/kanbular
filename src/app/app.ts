import { Component, inject, signal } from '@angular/core';
import { Header } from './core/components/header/header';
import { MenuBar } from './core/components/menu-bar/menu-bar';
import { RouterOutlet } from '@angular/router';
import { ToastContainer } from './core/components/toast/toast';
import { BoardLoader } from './core/components/board-loader/board-loader';
import { TaskService } from './shared/services/task.service';

@Component({
  imports: [Header, MenuBar, RouterOutlet, ToastContainer, BoardLoader],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('kanbular');
  protected readonly taskService = inject(TaskService);
}
