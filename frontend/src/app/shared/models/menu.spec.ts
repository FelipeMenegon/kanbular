import { DEFAULT_MENU_LAYOUT, normalizeMenuLayout } from './menu';

const idsOf = (value: unknown) => normalizeMenuLayout(value).items.map((i) => i.id);

describe('normalizeMenuLayout', () => {
  it('uses the default order when nothing was saved', () => {
    expect(normalizeMenuLayout(null)).toEqual(DEFAULT_MENU_LAYOUT);
  });

  it('puts an item that did not exist yet in its default place, not at the end', () => {
    const saved = ['projects', 'statistics', 'settings'].map((id) => ({ id, visible: true }));
    expect(idsOf({ items: saved })).toEqual(['projects', 'marketplace', 'statistics', 'settings']);
  });

  it('follows the item before it when the person changed the order', () => {
    const saved = ['settings', 'statistics', 'projects'].map((id) => ({ id, visible: true }));
    expect(idsOf({ items: saved })).toEqual(['settings', 'statistics', 'projects', 'marketplace']);
  });

  it('keeps an order that already has every item', () => {
    const saved = ['marketplace', 'settings', 'projects', 'statistics'].map((id) => ({ id }));
    expect(idsOf({ items: saved })).toEqual(['marketplace', 'settings', 'projects', 'statistics']);
  });
});
