import { Component, computed, inject, input } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { ThemeIcon } from '../../../../shared/components/theme-icon/theme-icon';
import { MENU_ITEMS } from '../../../../shared/models/menu';
import { Account } from '../../../../shared/services/account.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { AccentColor, Theme, logoSrc } from '../../../../shared/services/theme.service';
import { MenuDraft } from '../../settings-draft';

const ACCENT_NAMES: Record<AccentColor, string> = {
  purple: 'roxo',
  blue: 'azul',
  teal: 'turquesa',
  green: 'verde',
  orange: 'laranja',
  pink: 'rosa',
  red: 'vermelho',
};

// cartões de mentira do quadro: só a largura do título e a prioridade
const COLUMNS = [
  {
    title: 'A fazer',
    cards: [
      { width: 78, priority: 'high' },
      { width: 56, priority: 'low' },
      { width: 66, priority: 'medium' },
    ],
  },
  {
    title: 'Fazendo',
    cards: [
      { width: 70, priority: 'medium' },
      { width: 48, priority: 'high' },
    ],
  },
  {
    title: 'Concluído',
    cards: [
      { width: 60, priority: 'low' },
      { width: 74, priority: 'low' },
    ],
  },
];

// Miniatura do app (header, menu lateral e quadro) desenhada com as mesmas
// variáveis de cor do tema. Os atributos data-theme/data-accent na moldura
// fazem ela usar o tema do rascunho, mesmo que a página esteja em outro.
@Component({
  selector: 'app-preview',
  imports: [Avatar, ThemeIcon],
  templateUrl: './app-preview.html',
  styleUrl: './app-preview.scss',
})
export class AppPreview {
  readonly projects = inject(ProjectService);

  readonly theme = input.required<Theme>();
  readonly accent = input.required<AccentColor>();
  readonly menu = input.required<MenuDraft>();
  readonly account = input.required<Account>();

  readonly columns = COLUMNS;

  readonly collapsed = computed(() => this.menu().collapsed);

  readonly logo = computed(() => logoSrc('full', this.theme(), this.accent()));
  readonly logoMini = computed(() => logoSrc('mini', this.theme(), this.accent()));

  readonly items = computed(() =>
    this.menu()
      .layout.items.filter((item) => item.visible)
      .map((item) => MENU_ITEMS[item.id]),
  );

  // mesma regra do menu de verdade (MenuBar.favorites)
  readonly favorites = computed(() => {
    const { showFavorites, shortcuts } = this.menu().layout;
    return showFavorites ? this.projects.favorites().slice(0, shortcuts) : [];
  });

  readonly boardTitle = computed(() => this.projects.active()?.name ?? 'Meu quadro');

  readonly description = computed(
    () =>
      `Prévia do Kanbular no tema ${this.theme() === 'dark' ? 'escuro' : 'claro'}, ` +
      `destaque ${ACCENT_NAMES[this.accent()]}, menu ${this.collapsed() ? 'recolhido' : 'aberto'}.`,
  );
}
