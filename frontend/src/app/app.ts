import { Location } from '@angular/common';
import { Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Meta } from '@angular/platform-browser';
import { Header } from './core/components/header/header';
import { MenuBar } from './core/components/menu-bar/menu-bar';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ToastContainer } from './core/components/toast/toast';
import { BoardLoader } from './core/components/board-loader/board-loader';
import { AuthService } from './shared/services/auth.service';
import { BoardService } from './shared/services/board.service';
import { TaskService } from './shared/services/task.service';
import { TemplateService } from './shared/services/template.service';
import { ShortcutService } from './shared/services/shortcut.service';
import { looksLikePanel } from './pages/panel/panel.guard';
import { t } from './shared/i18n/translate';

// telas que ocupam a janela toda, sem header, menu lateral nem loader do quadro
const BARE_PAGES = ['/login', '/terms', '/confirm-email'];

// depois de entrar, espera a página aberta carregar antes de adiantar o Marketplace
const PRELOAD_DELAY_MS = 1000;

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

  private auth = inject(AuthService);
  private board = inject(BoardService);
  private templates = inject(TemplateService);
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

  // a página aberta: o primeiro pedaço do endereço ('' = o quadro)
  private readonly page = computed(() => this.url().split(/[/?#]/)[1] ?? '');

  // O Marketplace não espera pelo quadro, tem o próprio carregamento. Passar por
  // ele dispensa o loader até o fim deste carregamento: sem isso, trocar de página
  // rápido fazia o loader sumir e voltar por cima de tudo.
  private readonly loaderDismissed = linkedSignal<{ loading: boolean; page: string }, boolean>({
    source: () => ({ loading: this.taskService.isLoading(), page: this.page() }),
    computation: ({ loading, page }, previous) =>
      loading && (page === 'marketplace' || !!previous?.value),
  });

  // o loader do quadro; dispensado, só volta se abrirem o quadro antes de ele chegar
  protected readonly boardLoading = computed(() => {
    const dismissed = this.loaderDismissed(); // lido sempre: é assim que ele se zera
    if (!this.taskService.isLoading()) return false;
    return !dismissed || (this.page() === '' && !this.board.view());
  });

  constructor() {
    // o index.html sai em português; o Google lê a descrição depois que a página abre
    inject(Meta).updateTag({
      name: 'description',
      content: t(
        'Organize suas tarefas em quadros kanban, sozinho ou em equipe. Comece com um quadro pronto do Marketplace.',
      ),
    });

    effect((onCleanup) => {
      if (!this.auth.loggedIn()) return;
      const timer = setTimeout(() => this.templates.preload(), PRELOAD_DELAY_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  // atalhos de teclado (B, N, M...); no login não tem nada pra eles abrirem
  protected onKeydown(event: KeyboardEvent) {
    if (!this.bare()) this.shortcuts.handle(event);
  }
}
