import { t } from '../i18n/translate';

// Itens fixos do menu lateral e o layout que a pessoa escolhe em
// Configurações > Menu lateral (ordem, quais aparecem, atalhos de projeto).

export type MenuItemId = 'projects' | 'marketplace' | 'statistics' | 'settings';

export interface MenuItem {
  id: MenuItemId;
  label: string;
  icon: string;
  route: string;
  // não dá pra esconder: sem ele não teria como voltar pras configurações
  locked?: boolean;
}

export const MENU_ITEMS: Record<MenuItemId, MenuItem> = {
  projects: { id: 'projects', label: t('Meus Projetos'), icon: 'grid_view', route: '/my-projects' },
  marketplace: {
    id: 'marketplace',
    label: t('Marketplace'),
    icon: 'storefront',
    route: '/marketplace',
  },
  statistics: { id: 'statistics', label: t('Estatísticas'), icon: 'bar_chart', route: '/statistics' },
  settings: {
    id: 'settings',
    label: t('Configurações'),
    icon: 'settings',
    route: '/settings',
    locked: true,
  },
};

export interface MenuItemPref {
  id: MenuItemId;
  visible: boolean;
}

export interface MenuLayout {
  items: MenuItemPref[]; // na ordem em que aparecem
  showFavorites: boolean;
  showRecent: boolean;
  shortcuts: number; // quantos projetos em cada grupo (Favoritos, Recentes)
  showShortcutHint: boolean; // dica "Atalho M" no botão de recolher
}

export const SHORTCUT_OPTIONS = [3, 5, 8] as const;

export const DEFAULT_MENU_LAYOUT: MenuLayout = {
  items: [
    { id: 'projects', visible: true },
    { id: 'marketplace', visible: true },
    { id: 'statistics', visible: true },
    { id: 'settings', visible: true },
  ],
  showFavorites: true,
  showRecent: true,
  shortcuts: 5,
  showShortcutHint: true,
};

// Garante um layout válido a partir de qualquer coisa (ex.: JSON antigo do
// localStorage): cada item aparece uma vez, os travados ficam visíveis e
// itens novos entram no lugar padrão deles.
export function normalizeMenuLayout(value: unknown): MenuLayout {
  const raw = (value && typeof value === 'object' ? value : {}) as Partial<MenuLayout>;
  const ids = DEFAULT_MENU_LAYOUT.items.map((item) => item.id);

  const items: MenuItemPref[] = [];
  for (const item of Array.isArray(raw.items) ? raw.items : []) {
    if (!ids.includes(item?.id) || items.some((i) => i.id === item.id)) continue;
    items.push({ id: item.id, visible: MENU_ITEMS[item.id].locked || item.visible !== false });
  }
  // item que ainda não existia quando a pessoa salvou: logo depois do que vem
  // antes dele no menu padrão, e não perdido embaixo de Configurações
  ids.forEach((id, index) => {
    if (items.some((i) => i.id === id)) return;
    const previous = items.findIndex((i) => i.id === ids[index - 1]);
    items.splice(previous + 1, 0, { id, visible: true });
  });

  const shortcuts = SHORTCUT_OPTIONS.find((n) => n === raw.shortcuts);

  return {
    items,
    showFavorites: raw.showFavorites ?? DEFAULT_MENU_LAYOUT.showFavorites,
    showRecent: raw.showRecent ?? DEFAULT_MENU_LAYOUT.showRecent,
    shortcuts: shortcuts ?? DEFAULT_MENU_LAYOUT.shortcuts,
    showShortcutHint: raw.showShortcutHint ?? DEFAULT_MENU_LAYOUT.showShortcutHint,
  };
}
