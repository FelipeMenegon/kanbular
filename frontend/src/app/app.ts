import { Location } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Header } from './core/components/header/header';
import { MenuBar } from './core/components/menu-bar/menu-bar';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ToastContainer } from './core/components/toast/toast';
import { BoardLoader } from './core/components/board-loader/board-loader';
import { TaskService } from './shared/services/task.service';
import { ShortcutService } from './shared/services/shortcut.service';
import { looksLikePanel } from './pages/panel/panel.guard';

// telas que ocupam a janela toda, sem header, menu lateral nem loader do quadro
const BARE_PAGES = ['/login', '/terms'];

@Component({
  imports: [Header, MenuBar, RouterOutlet, ToastContainer, BoardLoader],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class App {
  protected readonly title = signal('kanbular');
  protected readonly taskService = inject(TaskService);

  private router = inject(Router);
  private shortcuts = inject(ShortcutService);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    // antes da primeira navegação o router ainda diz "/"; o endereço já está certo
    { initialValue: inject(Location).path() || '/' },
  );

  protected readonly bare = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    return BARE_PAGES.includes(path) || looksLikePanel(path.slice(1));
  });

  // atalhos de teclado (B, N, M...); no login não tem nada pra eles abrirem
  protected onKeydown(event: KeyboardEvent) {
    if (!this.bare()) this.shortcuts.handle(event);
  }
}
