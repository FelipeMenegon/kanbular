import { Component, DOCUMENT, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { MenuService } from '../../../shared/services/menu.service';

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

  readonly collapsed = this.menu.collapsed;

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
