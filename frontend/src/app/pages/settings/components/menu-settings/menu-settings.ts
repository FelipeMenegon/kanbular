import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDragPlaceholder,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import {
  afterNextRender,
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  Injector,
  viewChildren,
} from '@angular/core';
import { MENU_ITEMS, MenuItemId, MenuLayout, SHORTCUT_OPTIONS } from '../../../../shared/models/menu';
import { SettingsDraft } from '../../settings-draft';
import { AppPreview } from '../app-preview/app-preview';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';

@Component({
  selector: 'app-menu-settings',
  imports: [AppPreview, CdkDropList, CdkDrag, CdkDragHandle, CdkDragPlaceholder, TranslatePipe],
  templateUrl: './menu-settings.html',
  styleUrl: './menu-settings.scss',
})
export class MenuSettings {
  readonly draft = inject(SettingsDraft);

  private injector = inject(Injector);
  private document = inject(DOCUMENT);

  readonly shortcutOptions = SHORTCUT_OPTIONS;

  private readonly rows = viewChildren<ElementRef<HTMLElement>>('row');

  // itens do rascunho com nome e ícone, na ordem escolhida
  readonly items = computed(() =>
    this.draft.menu().layout.items.map((pref) => ({ ...MENU_ITEMS[pref.id], visible: pref.visible })),
  );

  setCollapsed(collapsed: boolean) {
    this.draft.menu.update((menu) => ({ ...menu, collapsed }));
  }

  setLayout(change: Partial<MenuLayout>) {
    this.draft.menu.update((menu) => ({ ...menu, layout: { ...menu.layout, ...change } }));
  }

  setVisible(id: MenuItemId, visible: boolean) {
    const items = this.draft.menu().layout.items.map((i) => (i.id === id ? { ...i, visible } : i));
    this.setLayout({ items });
  }

  // arrastar pela alça
  drop(event: CdkDragDrop<unknown>) {
    this.move(event.previousIndex, event.currentIndex);
  }

  // botões de subir/descer, pra quem usa teclado: os itens deslizam até o novo lugar
  step(from: number, to: number) {
    const before = this.positions();
    this.move(from, to);
    afterNextRender(() => this.slide(before, this.draft.menu().layout.items[to]?.id), {
      injector: this.injector,
    });
  }

  private positions() {
    return new Map(
      this.rows().map(({ nativeElement: el }) => [
        el.dataset['id'],
        el.getBoundingClientRect().top,
      ]),
    );
  }

  // FLIP: cada item começa onde estava e anima até a posição nova
  private slide(before: Map<string | undefined, number>, movedId?: string) {
    if (this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    for (const { nativeElement: el } of this.rows()) {
      const id = el.dataset['id'];
      const delta = (before.get(id) ?? 0) - el.getBoundingClientRect().top;
      if (!delta) continue;

      const moved = id === movedId;
      const shadow = moved ? getComputedStyle(el).getPropertyValue('--shadow-dropdown') : '';
      el.animate(
        moved
          ? [
              { transform: `translateY(${delta}px) scale(1)`, boxShadow: 'none' },
              {
                transform: `translateY(${delta / 2}px) scale(1.02)`,
                boxShadow: shadow,
                offset: 0.5,
              },
              { transform: 'none', boxShadow: 'none' },
            ]
          : [{ transform: `translateY(${delta}px)` }, { transform: 'none' }],
        { duration: 280, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      );
      // o item que o usuário moveu passa por cima dos outros
      if (moved) {
        el.style.zIndex = '1';
        setTimeout(() => (el.style.zIndex = ''), 280);
      }
    }
  }

  move(from: number, to: number) {
    const items = [...this.draft.menu().layout.items];
    if (to < 0 || to >= items.length || from === to) return;
    moveItemInArray(items, from, to);
    this.setLayout({ items });
  }
}
