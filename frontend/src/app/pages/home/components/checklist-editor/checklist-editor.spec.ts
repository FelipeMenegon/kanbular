import { TestBed } from '@angular/core/testing';
import { ChecklistEditor } from './checklist-editor';

describe('ChecklistEditor', () => {
  async function render() {
    const fixture = TestBed.createComponent(ChecklistEditor);
    fixture.componentRef.setInput('items', [
      { text: 'Um', done: false },
      { text: 'Dois', done: false },
    ]);
    await fixture.whenStable();
    return {
      fixture,
      editor: fixture.componentInstance,
      page: fixture.nativeElement as HTMLElement,
    };
  }

  it('marca um item e conta os feitos', async () => {
    const { fixture, editor, page } = await render();

    page.querySelectorAll<HTMLInputElement>('input[type=checkbox]')[1].click();
    await fixture.whenStable();

    expect(editor.items().map((item) => item.done)).toEqual([false, true]);
    expect(page.querySelector('.progress')!.textContent).toContain('1/2');
  });

  it('adiciona no fim e apaga o item que ficou vazio', async () => {
    const { fixture, editor, page } = await render();

    const next = page.querySelector<HTMLInputElement>('.ui-input')!;
    next.value = ' Três ';
    next.dispatchEvent(new Event('input'));
    next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    const first = page.querySelector<HTMLInputElement>('.text')!;
    first.value = '';
    first.dispatchEvent(new Event('input'));
    first.dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(editor.items().map((item) => item.text)).toEqual(['Dois', 'Três']);
  });
});
