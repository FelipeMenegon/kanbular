import { Component, computed, inject, input } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { ThemeIcon } from '../../../../shared/components/theme-icon/theme-icon';
import { MENU_ITEMS } from '../../../../shared/models/menu';
import { Account } from '../../../../shared/services/account.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { AccentColor, Theme, logoSrc } from '../../../../shared/services/theme.service';
import { MenuDraft } from '../../settings-draft';
import { t } from '../../../../shared/i18n/translate';

const ACCENT_NAMES: Record<AccentColor, string> = {
  purple: t('roxo'),
  blue: t('azul'),
  teal: t('turquesa'),
  green: t('verde'),
  orange: t('laranja'),
  pink: t('rosa'),
  red: t('vermelho'),
};

// cartões de mentira do quadro: só a largura do título e a prioridade
const COLUMNS = [
  {
    title: t('A fazer'),
    cards: [
      { width: 78, priority: 'high' },
      { width: 56, priority: 'low' },
      { width: 66, priority: 'medium' },
    ],
  },
  {
    title: t('Fazendo'),
    cards: [
      { width: 70, priority: 'medium' },
      { width: 48, priority: 'high' },
    ],
  },
  {
    title: t('Concluído'),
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
  private projects = inject(ProjectService);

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

  // mesma regra do menu de verdade (MenuBar.sections): recolhido, o projeto
  // que já apareceu num grupo de cima não se repete
  readonly sections = computed(() => {
    const { showFavorites, showRecent, shortcuts } = this.menu().layout;
    const sections = [];

    const open = this.projects.active();
    if (open) {
      sections.push({ id: 'open', title: t('Aberto'), items: [open] });
    }
    if (showFavorites) {
      sections.push({ id: 'favorites', title: t('Favoritos'), items: this.projects.favorites() });
    }
    if (showRecent) {
      sections.push({ id: 'recent', title: t('Recentes'), items: this.projects.recent() });
    }

    const seen = new Set<number>();
    return sections
      .map((section) => {
        const items = section.items
          .slice(0, shortcuts)
          .filter((project) => !this.collapsed() || !seen.has(project.id));
        items.forEach((project) => seen.add(project.id));
        return { ...section, items };
      })
      .filter((section) => section.items.length > 0);
  });

  readonly boardTitle = computed(() => this.projects.active()?.name ?? t('Meu quadro'));

  readonly description = computed(() =>
    t('Prévia do Kanbular no tema {theme}, destaque {accent}, menu {menu}.', {
      theme: this.theme() === 'dark' ? t('escuro') : t('claro'),
      accent: ACCENT_NAMES[this.accent()],
      menu: this.collapsed() ? t('recolhido') : t('aberto'),
    }),
  );
}
