import { TestBed } from '@angular/core/testing';
import { MAX_LABELS } from '../../../../shared/models/task';
import { LabelEditor } from './label-editor';

describe('LabelEditor', () => {
  async function render(labels: string[]) {
    const fixture = TestBed.createComponent(LabelEditor);
    fixture.componentRef.setInput('labels', labels);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const field = () => page.querySelector('input')!;
    const type = async (text: string, then?: Event) => {
      field().value = text;
      field().dispatchEvent(new Event('input'));
      if (then) field().dispatchEvent(then);
      await fixture.whenStable();
    };
    return { editor: fixture.componentInstance, page, field, type, fixture };
  }

  it('adiciona com Enter, com vírgula e ao sair do campo', async () => {
    const { editor, type, field } = await render([]);

    await type('Bug', new KeyboardEvent('keydown', { key: 'Enter' }));
    await type('Site,');
    await type('  Urgente  ', new Event('blur'));

    expect(editor.labels()).toEqual(['Bug', 'Site', 'Urgente']);
    expect(field().value).toBe('');
  });

  it('não repete uma etiqueta que só muda a maiúscula', async () => {
    const { editor, type } = await render(['Bug']);
    await type('bug', new Event('blur'));
    expect(editor.labels()).toEqual(['Bug']);
  });

  it('tira a etiqueta e esconde o campo no limite', async () => {
    const { editor, page, fixture } = await render(
      Array.from({ length: MAX_LABELS }, (_, i) => `E${i}`),
    );
    expect(page.querySelector('input')).toBeNull();

    page.querySelector('button')!.click();
    await fixture.whenStable();
    expect(editor.labels()).not.toContain('E0');
    expect(page.querySelector('input')).not.toBeNull();
  });
});
