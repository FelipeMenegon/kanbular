import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

// guarda a escolha da pessoa entre visitas
const STORAGE_KEY = 'kanbular-menu-collapsed';

// até essa largura o menu começa recolhido (só ícones) se ainda não há escolha salva
const AUTO_COLLAPSE_WIDTH = 1024;

// Estado do menu lateral (aberto/recolhido). Fica num service porque o header
// também reage a ele: com o menu recolhido, o logo vira o "K" mini.
@Injectable({
  providedIn: 'root',
})
export class MenuService {
  private window = inject(DOCUMENT).defaultView;

  readonly collapsed = signal(this.savedState() ?? this.defaultState());

  // só salva quando a pessoa escolhe; sem escolha, o padrão segue a largura da tela
  toggle() {
    this.collapsed.update((collapsed) => !collapsed);
    this.save(this.collapsed());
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
