import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { MenuLayout, normalizeMenuLayout } from '../models/menu';

// guarda a escolha da pessoa entre visitas
const STORAGE_KEY = 'kanbular-menu-collapsed';
const LAYOUT_KEY = 'kanbular-menu-layout';

// até essa largura o menu começa recolhido (só ícones) se ainda não há escolha salva
const AUTO_COLLAPSE_WIDTH = 1024;

// Estado do menu lateral (aberto/recolhido) e o layout dele (ordem dos itens,
// atalhos de projeto). Fica num service porque o header também reage ao
// estado: com o menu recolhido, o logo vira o "K" mini.
@Injectable({
  providedIn: 'root',
})
export class MenuService {
  private window = inject(DOCUMENT).defaultView;

  readonly collapsed = signal(this.savedState() ?? this.defaultState());

  readonly layout = signal<MenuLayout>(normalizeMenuLayout(this.savedLayout()));

  // só salva quando a pessoa escolhe; sem escolha, o padrão segue a largura da tela
  toggle() {
    this.setCollapsed(!this.collapsed());
  }

  setCollapsed(collapsed: boolean) {
    this.collapsed.set(collapsed);
    this.write(STORAGE_KEY, String(collapsed));
  }

  setLayout(layout: MenuLayout) {
    const normalized = normalizeMenuLayout(layout);
    this.layout.set(normalized);
    this.write(LAYOUT_KEY, JSON.stringify(normalized));
  }

  private defaultState(): boolean {
    return (this.window?.innerWidth ?? Infinity) <= AUTO_COLLAPSE_WIDTH;
  }

  private savedState(): boolean | null {
    const saved = this.read(STORAGE_KEY);
    return saved === 'true' ? true : saved === 'false' ? false : null;
  }

  private savedLayout(): unknown {
    try {
      return JSON.parse(this.read(LAYOUT_KEY) ?? 'null');
    } catch {
      return null;
    }
  }

  private read(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // storage bloqueado: o estado só não fica salvo
    }
  }
}
