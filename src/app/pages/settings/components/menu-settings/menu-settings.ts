import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDragPlaceholder,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { Component, computed, inject } from '@angular/core';
import { MENU_ITEMS, MenuItemId, MenuLayout, SHORTCUT_OPTIONS } from '../../../../shared/models/menu';
import { SettingsDraft } from '../../settings-draft';
import { AppPreview } from '../app-preview/app-preview';

@Component({
  selector: 'app-menu-settings',
  imports: [AppPreview, CdkDropList, CdkDrag, CdkDragHandle, CdkDragPlaceholder],
  templateUrl: './menu-settings.html',
  styleUrl: './menu-settings.scss',
})
export class MenuSettings {
  readonly draft = inject(SettingsDraft);

  readonly shortcutOptions = SHORTCUT_OPTIONS;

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

  // botões de subir/descer, pra quem usa teclado
  move(from: number, to: number) {
    const items = [...this.draft.menu().layout.items];
    if (to < 0 || to >= items.length || from === to) return;
    moveItemInArray(items, from, to);
    this.setLayout({ items });
  }
}
