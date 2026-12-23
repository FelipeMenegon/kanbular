import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { MenuService } from './menu.service';
import { ProjectService } from './project.service';
import { TaskService } from './task.service';

// Atalhos de uma tecla só, com a inicial do que fazem em português (B de
// Buscar, N de Nova...). Não pedem Ctrl, Shift nem AltGr, então funcionam
// igual em qualquer teclado, inclusive no ABNT2 dos notebooks, onde "/" e "["
// são difíceis de achar. A lista que a pessoa vê fica em
// Configurações > Atalhos (shortcut-settings).

// páginas que abrem com uma letra
const PAGES: Record<string, string> = {
  q: '/', // Quadro
  p: '/my-projects', // Projetos
  t: '/marketplace', // Templates (o M já é do menu)
  e: '/statistics', // Estatísticas
  c: '/settings', // Configurações
  a: '/settings/shortcuts', // Atalhos
};

// a pessoa está escrevendo num campo: as letras são texto, não atalho
export function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

@Injectable({
  providedIn: 'root',
})
export class ShortcutService {
  private window = inject(DOCUMENT).defaultView;
  private document = inject(DOCUMENT);
  private router = inject(Router);
  private menu = inject(MenuService);
  private projects = inject(ProjectService);
  private tasks = inject(TaskService);

  // a busca mora no header e escuta aqui: cada B pede pra ela se focar
  readonly focusSearch = new Subject<void>();

  // chamado pelo App a cada tecla apertada em qualquer lugar da página
  handle(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (event.defaultPrevented || isTyping(event.target)) return;
    // com uma janela aberta (nova tarefa, detalhes, notificações) só vale o Esc dela
    if (this.document.querySelector('[role="dialog"], dialog[open]')) return;

    // toLowerCase: com Caps Lock ligado a tecla chega maiúscula
    const action = this.actionFor(event.key.toLowerCase());
    if (!action) return;

    event.preventDefault();
    action();
  }

  private actionFor(key: string): (() => void) | null {
    if (PAGES[key]) return () => this.router.navigateByUrl(PAGES[key]);

    switch (key) {
      case 'b':
        return () => this.focusSearch.next();
      case 'n':
        return () => this.create();
      case 'm':
        // no celular o menu é a barra do rodapé e não recolhe
        return this.isMobile() ? null : () => this.menu.toggle();
      default:
        return null;
    }
  }

  // N: em "Meus Projetos" cria um projeto, no Marketplace um template; nas outras
  // páginas, uma tarefa no quadro
  private async create() {
    const path = this.router.url.split(/[?#]/)[0];
    if (path.startsWith('/my-projects')) {
      this.projects.openCreate();
      return;
    }
    if (path.startsWith('/marketplace')) {
      this.router.navigateByUrl('/marketplace/new');
      return;
    }
    // fora do quadro, vai pra ele antes (pode falhar: Configurações com algo não salvo)
    if (path !== '/' && !(await this.router.navigateByUrl('/'))) return;
    this.tasks.openModal();
  }

  private isMobile() {
    return !!this.window?.matchMedia?.('(max-width: 768px)').matches;
  }
}
