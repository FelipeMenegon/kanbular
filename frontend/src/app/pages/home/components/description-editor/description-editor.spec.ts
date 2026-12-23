import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { DescriptionEditor } from './description-editor';
import { AttachmentService } from '../../../../shared/services/attachment.service';
import { Attachment } from '../../../../shared/models/attachment';
import { plainDescription } from '../../../../shared/utils/description';

@Component({
  imports: [FormsModule, DescriptionEditor],
  template: `<app-description-editor name="d" [(ngModel)]="value" />`,
})
class Host {
  value = signal('');
}

class FakeAttachments {
  uploads: Subject<Attachment>[] = [];
  uploadInline() {
    const upload = new Subject<Attachment>();
    this.uploads.push(upload);
    return upload;
  }
  url(id: number) {
    return `http://api/attachments/${id}`;
  }
}

const png = () => new File([new Uint8Array([1, 2, 3])], 'image.png', { type: 'image/png' });

function pasteEvent(files: File[], text = '') {
  const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
  Object.defineProperty(event, 'clipboardData', {
    value: { files, getData: (type: string) => (type === 'text/plain' ? text : '') },
  });
  return event;
}

function placeCaret(node: Node, offset: number) {
  const range = document.createRange();
  range.setStart(node, offset);
  range.collapse(true);
  getSelection()!.removeAllRanges();
  getSelection()!.addRange(range);
}

describe('DescriptionEditor', () => {
  let fixture: ComponentFixture<Host>;
  let editor: HTMLElement;
  let api: FakeAttachments;

  async function setValue(value: string) {
    fixture.componentInstance.value.set(value);
    await fixture.whenStable();
    // o ngModel escreve o valor numa microtask
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  beforeAll(() => {
    URL.createObjectURL ??= () => 'blob:fake';
    URL.revokeObjectURL ??= () => {};
    // o jsdom não tem layout nem execCommand
    Element.prototype.scrollIntoView ??= () => {};
    document.execCommand ??= () => true;
  });

  beforeEach(async () => {
    api = new FakeAttachments();
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [{ provide: AttachmentService, useValue: api }],
    }).compileComponents();

    fixture = TestBed.createComponent(Host);
    editor = fixture.nativeElement.querySelector('app-description-editor');
    document.body.append(fixture.nativeElement);
    await setValue('');
  });

  it('shows code written by someone else as plain text, never runs it', async () => {
    const attack = '<img src=x onerror=alert(1)>\n<script>alert(1)</script>\n[[img:1" onerror="alert(1)]]';

    await setValue(attack);

    expect(editor.querySelector('img, script')).toBeNull();
    expect(editor.textContent).toContain('<script>alert(1)</script>');
  });

  it('mostra cada linha como um bloco e cada [[img:ID]] como imagem', async () => {
    await setValue('linha 1\n\n[[img:7]]\ndepois');

    const children = Array.from(editor.children) as HTMLElement[];
    expect(children.map((c) => c.className || c.textContent)).toEqual([
      'linha 1',
      '',
      'desc-image',
      'depois',
    ]);
    expect(children[2].querySelector('img')!.getAttribute('src')).toBe('http://api/attachments/7');
  });

  it('imagem no fim ganha uma linha vazia embaixo, sem mudar o valor salvo', async () => {
    await setValue('texto\n[[img:3]]');
    expect(editor.lastElementChild!.innerHTML).toBe('<br>');

    editor.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.value().trim()).toBe('texto\n[[img:3]]');
  });

  it('lê de volta o que o navegador gera ao digitar (div, br, nbsp)', async () => {
    editor.innerHTML = '<div>a&nbsp; b</div><div><br></div><div>c<br>d<br></div>';
    editor.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.value()).toBe('a  b\n\nc\nd');
  });

  it('colar imagem no meio da linha quebra a linha e deixa o cursor embaixo', async () => {
    await setValue('antes depois');
    placeCaret(editor.firstChild!.firstChild!, 'antes '.length);

    editor.dispatchEvent(pasteEvent([png()]));
    const [before, image, after] = Array.from(editor.children) as HTMLElement[];

    expect(before.textContent).toBe('antes ');
    expect(image.classList).toContain('is-uploading');
    expect(after.textContent).toBe('depois');
    expect(getSelection()!.getRangeAt(0).startContainer).toBe(after);

    // enquanto sobe, a imagem não entra no valor e o editor avisa que está subindo
    const component = fixture.debugElement.children[0].componentInstance as DescriptionEditor;
    expect(component.uploading()).toBe(true);
    expect(fixture.componentInstance.value()).toBe('antes \ndepois');

    api.uploads[0].next({ id: 42 } as Attachment);
    expect(component.uploading()).toBe(false);
    expect(fixture.componentInstance.value()).toBe('antes \n[[img:42]]\ndepois');
  });

  it('colar imagem numa descrição vazia deixa uma linha pra escrever embaixo', async () => {
    placeCaret(editor.firstChild!, 0);
    editor.dispatchEvent(pasteEvent([png()]));
    api.uploads[0].next({ id: 1 } as Attachment);

    const children = Array.from(editor.children) as HTMLElement[];
    expect(children.map((c) => c.className || c.innerHTML)).toEqual(['desc-image', '<br>']);
    expect(getSelection()!.getRangeAt(0).startContainer).toBe(children[1]);
    expect(fixture.componentInstance.value()).toBe('[[img:1]]\n');
  });

  it('se o upload falha, a imagem some', async () => {
    placeCaret(editor.firstChild!, 0);
    editor.dispatchEvent(pasteEvent([png()]));
    api.uploads[0].error(new Error('500'));

    expect(editor.querySelector('.desc-image')).toBeNull();
    expect(fixture.componentInstance.value()).toBe('');
  });

  it('ignora arquivos que não são imagem e não sobe nada', async () => {
    placeCaret(editor.firstChild!, 0);
    const pdf = new File(['x'], 'doc.pdf', { type: 'application/pdf' });
    editor.dispatchEvent(pasteEvent([pdf]));

    expect(api.uploads.length).toBe(0);
    expect(editor.querySelector('.desc-image')).toBeNull();
  });

  it('com texto no clipboard (ex: células do Excel), cola o texto e não a imagem', async () => {
    placeCaret(editor.firstChild!, 0);
    editor.dispatchEvent(pasteEvent([png()], 'A1\tB1'));
    expect(api.uploads.length).toBe(0);
  });

  it('o x da imagem remove ela do valor', async () => {
    await setValue('a\n[[img:5]]\nb');
    (editor.querySelector('.desc-image-remove') as HTMLElement).click();
    expect(fixture.componentInstance.value()).toBe('a\nb');
  });

  it('o card e a busca usam a descrição sem as imagens', () => {
    expect(plainDescription('a\n[[img:5]]\n\n\n[[img:6]]\nb')).toBe('a\n\nb');
    expect(plainDescription('[[img:5]]')).toBe('');
  });
});
