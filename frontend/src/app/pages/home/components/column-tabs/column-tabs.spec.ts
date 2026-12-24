import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BoardColumn } from '../../../../shared/models/project';
import { ColumnTabs } from './column-tabs';

const column = (key: string): BoardColumn => ({
  id: 1,
  projectId: 7,
  key,
  name: `Coluna ${key}`,
  color: 'gray',
  position: 0,
  sort: 'manual',
});

describe('ColumnTabs', () => {
  let fixture: ComponentFixture<ColumnTabs>;
  let element: HTMLElement;
  const buttons = () => Array.from(element.querySelectorAll<HTMLButtonElement>('button[data-key]'));

  beforeEach(async () => {
    fixture = TestBed.createComponent(ColumnTabs);
    fixture.componentRef.setInput('tabs', [
      { column: column('todo'), count: 3, blocked: false },
      { column: column('done'), count: 0, blocked: true },
    ]);
    fixture.componentRef.setInput('active', 'todo');
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('shows each column with its count and marks the one on the screen', () => {
    expect(buttons().map((b) => b.querySelector('.count')!.textContent)).toEqual(['3', '0']);
    expect(buttons().map((b) => b.getAttribute('aria-current'))).toEqual(['true', null]);
  });

  it('tells which column was tapped', () => {
    const picked = vi.fn();
    fixture.componentInstance.picked.subscribe(picked);
    buttons()[1].click();
    expect(picked).toHaveBeenCalledExactlyOnceWith('done');
  });

  it('only offers a new column to who can create one', async () => {
    expect(element.querySelector('.add')).toBeNull();
    fixture.componentRef.setInput('canAdd', true);
    await fixture.whenStable();
    expect(element.querySelector('.add')).not.toBeNull();
  });

  it('finds the tab under the finger while dragging', () => {
    buttons().forEach((button, i) => {
      button.getBoundingClientRect = () => new DOMRect(i * 100, 100, 90, 40);
    });
    expect(fixture.componentInstance.keyAt(150, 120)).toBe('done');
    expect(fixture.componentInstance.keyAt(95, 120)).toBeNull(); // no vão entre as duas
    expect(fixture.componentInstance.keyAt(150, 300)).toBeNull(); // no meio do quadro
  });
});
