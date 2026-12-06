import { Component, DOCUMENT, inject, signal } from '@angular/core';

// guarda a escolha da pessoa entre visitas
const STORAGE_KEY = 'kanbular-menu-collapsed';

// até essa largura o menu começa recolhido (só ícones) se ainda não há escolha salva
const AUTO_COLLAPSE_WIDTH = 1024;

@Component({
  imports: [],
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

  readonly collapsed = signal(this.savedState() ?? this.defaultState());

  // só salva quando a pessoa escolhe; sem escolha, o padrão segue a largura da tela
  toggle() {
    this.collapsed.update((collapsed) => !collapsed);
    this.save(this.collapsed());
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

  private defaultState(): boolean {
    return (this.window?.innerWidth ?? Infinity) <= AUTO_COLLAPSE_WIDTH;
  }

  private save(collapsed: boolean) {
    try {
      localStorage.setItem(STORAGE_KEY, String(collapsed));
    } catch {
      // storage bloqueado: o estado só não fica salvo
    }
  }

  private savedState(): boolean | null {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'true' ? true : saved === 'false' ? false : null;
    } catch {
      return null;
    }
  }
}
