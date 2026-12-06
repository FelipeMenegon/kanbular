import { Component, DOCUMENT, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { MenuService } from '../../../shared/services/menu.service';
import { ProjectService } from '../../../shared/services/project.service';

// quantos projetos cabem em cada grupo de atalhos do menu
const MAX_SHORTCUTS = 5;

@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-menu-bar',
  styleUrl: './menu-bar.scss',
  templateUrl: './menu-bar.html',
  host: {
    '[class.collapsed]': 'collapsed()',
    '(document:keydown)': 'onGlobalKeydown($event)',
  },
})
export class MenuBar {
  private window = inject(DOCUMENT).defaultView;
  private menu = inject(MenuService);
  private router = inject(Router);

  readonly projects = inject(ProjectService);

  readonly collapsed = this.menu.collapsed;

  // atalhos pros projetos: favoritos e, abaixo, os recentes que não são favoritos
  // (pra não repetir). Grupo vazio não aparece.
  readonly sections = computed(() =>
    [
      { id: 'favorites', title: 'Favoritos', items: this.projects.favorites() },
      { id: 'recent', title: 'Recentes', items: this.projects.sorted().filter((p) => !p.favorite) },
    ]
      .map((section) => ({ ...section, items: section.items.slice(0, MAX_SHORTCUTS) }))
      .filter((section) => section.items.length > 0),
  );

  // o projeto ativo só fica destacado quando o quadro ("/") está aberto
  readonly onBoard = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.isBoard(this.router.url)),
    ),
    { initialValue: this.isBoard(this.router.url) },
  );

  open(id: number) {
    this.projects.setActive(id);
    this.router.navigateByUrl('/');
  }

  private isBoard(url: string) {
    return url.split(/[?#]/)[0] === '/';
  }

  // os itens são <li> com routerLink, que só reage a clique; Enter navega pelo teclado
  goTo(url: string) {
    this.router.navigateByUrl(url);
  }

  toggle() {
    this.menu.toggle();
  }

  // atalho "[" abre/recolhe o menu, como em editores de código
  onGlobalKeydown(event: KeyboardEvent) {
    if (event.key !== '[' || event.ctrlKey || event.metaKey || event.altKey) return;

    const target = event.target as HTMLElement | null;
    const typing =
      !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if (typing) return;

    // no celular o menu é a barra do rodapé e não recolhe
    if (this.window?.matchMedia?.('(max-width: 768px)').matches) return;

    event.preventDefault();
    this.toggle();
  }
}
