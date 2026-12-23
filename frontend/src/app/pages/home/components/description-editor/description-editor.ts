import {
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  ViewEncapsulation,
  computed,
  forwardRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { AttachmentService, uploadErrorMessage } from '../../../../shared/services/attachment.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { imagesFromPaste, validateFile } from '../../../../shared/utils/attachments';
import { MAX_INLINE_IMAGES, imageIdOf, imageToken } from '../../../../shared/utils/description';
import { t } from '../../../../shared/i18n/translate';

const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'PRE', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6']);

/**
 * Campo de descrição que aceita imagem colada (Ctrl+V) no meio do texto.
 *
 * O valor (ngModel) continua sendo texto puro: cada imagem vira uma linha
 * "[[img:ID]]". No DOM, cada linha de texto é um <div> e cada imagem um bloco
 * não editável, então dá pra colar a imagem e continuar escrevendo embaixo.
 * A imagem sobe na hora em que é colada; enquanto sobe, `uploading()` é true.
 */
@Component({
  selector: 'app-description-editor',
  template: '',
  styleUrl: './description-editor.scss',
  // os blocos de imagem são criados à mão (fora do template), então os estilos
  // não podem depender dos atributos de encapsulamento do Angular
  encapsulation: ViewEncapsulation.None,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DescriptionEditor), multi: true },
  ],
  host: {
    '[attr.contenteditable]': '!disabled()',
    '[attr.aria-readonly]': 'disabled() || null',
    '[class.is-disabled]': 'disabled()',
    role: 'textbox',
    'aria-multiline': 'true',
    spellcheck: 'true',
    '[attr.data-placeholder]': 'placeholder()',
    '[class.is-empty]': 'isEmpty()',
    '(input)': 'emitChange()',
    '(paste)': 'onPaste($event)',
    '(beforeinput)': 'onBeforeInput($event)',
    '(drop)': '$event.preventDefault()',
    '(click)': 'onClick($event)',
    '(blur)': 'onTouched()',
  },
})
export class DescriptionEditor implements ControlValueAccessor, OnDestroy {
  private el: HTMLElement = inject(ElementRef).nativeElement;
  private attachments = inject(AttachmentService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);

  placeholder = input('');

  isEmpty = signal(true);
  disabled = signal(false); // só leitura (ngModel com [disabled])
  private pendingUploads = signal(0);
  uploading = computed(() => this.pendingUploads() > 0);

  private lastValue: string | null = null;
  private objectUrls: string[] = [];
  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  ngOnDestroy() {
    this.objectUrls.forEach((url) => URL.revokeObjectURL(url));
  }

  // ControlValueAccessor

  writeValue(value: string | null) {
    const text = (value ?? '').replace(/\r/g, '');
    if (text === this.lastValue) return; // veio da própria digitação: não mexe no cursor

    this.lastValue = text;
    this.render(text);
    this.updateEmpty();
  }

  setDisabledState(disabled: boolean) {
    this.disabled.set(disabled);
  }

  registerOnChange(fn: (value: string) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  emitChange() {
    const value = this.serialize();
    this.lastValue = value;
    this.updateEmpty();
    this.onChange(value);
  }

  // Eventos

  onPaste(event: ClipboardEvent) {
    event.preventDefault();

    const images = imagesFromPaste(event);
    if (images.length) {
      this.insertImages(images);
      return;
    }

    // texto sempre entra puro (sem negrito, cores, tabelas de quem copiou do Word)
    const text = event.clipboardData?.getData('text/plain');
    if (text) document.execCommand('insertText', false, text.replace(/\r/g, ''));
  }

  onBeforeInput(event: InputEvent) {
    // sem Ctrl+B/I/U: a descrição é texto puro
    if (event.inputType.startsWith('format')) event.preventDefault();
  }

  onClick(event: MouseEvent) {
    const remove = (event.target as HTMLElement).closest('.desc-image-remove');
    if (!remove || this.disabled()) return;

    event.preventDefault();
    remove.closest('.desc-image')?.remove();
    if (!this.el.childNodes.length) this.el.append(this.textLine(''));
    this.emitChange();
  }

  // Imagens

  private insertImages(files: File[]) {
    let room = MAX_INLINE_IMAGES - this.el.querySelectorAll('.desc-image').length;

    for (const file of files) {
      const error = validateFile(file);
      if (error) {
        this.toast.error(error);
        continue;
      }
      if (room-- <= 0) {
        this.toast.error(t('Limite de {max} imagens na descrição', { max: MAX_INLINE_IMAGES }));
        break;
      }

      const url = URL.createObjectURL(file);
      this.objectUrls.push(url);

      const block = this.imageBlock(url, null);
      block.classList.add('is-uploading');
      this.insertBlockAtCaret(block);

      this.pendingUploads.update((n) => n + 1);
      this.attachments
        .uploadInline(file)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (attachment) => {
            block.dataset['id'] = String(attachment.id);
            block.classList.remove('is-uploading');
            this.pendingUploads.update((n) => n - 1);
            this.emitChange();
          },
          error: (error) => {
            block.remove();
            this.pendingUploads.update((n) => n - 1);
            this.toast.error(uploadErrorMessage(file, error));
            this.emitChange();
          },
        });
    }

    this.emitChange();
  }

  // quebra a linha onde está o cursor: [texto antes] [imagem] [texto depois]
  // e deixa o cursor no começo da linha de baixo, pra continuar escrevendo
  private insertBlockAtCaret(block: HTMLElement) {
    const selection = getSelection();
    const range =
      selection?.rangeCount && this.el.contains(selection.getRangeAt(0).startContainer)
        ? selection.getRangeAt(0)
        : null;

    let after: HTMLElement;

    if (!range) {
      this.el.append(block);
      after = this.textLine('');
      block.after(after);
    } else {
      range.deleteContents();
      const { startContainer, startOffset } = range;

      if (startContainer === this.el) {
        // cursor entre dois blocos
        this.el.insertBefore(block, this.el.childNodes[startOffset] ?? null);
        after = this.textLine('');
        block.after(after);
      } else {
        const line = this.lineOf(startContainer);

        const tail = document.createRange();
        tail.setStart(startContainer, startOffset);
        tail.setEnd(line, line.childNodes.length);

        after = document.createElement('div');
        after.append(tail.extractContents());
        line.after(block, after);

        if (this.isBlankLine(line)) line.remove();
      }
    }

    if (this.isBlankLine(after)) after.replaceChildren(document.createElement('br'));

    const caret = document.createRange();
    caret.setStart(after, 0);
    caret.collapse(true);
    selection?.removeAllRanges();
    selection?.addRange(caret);
    after.scrollIntoView({ block: 'nearest' });
  }

  // a linha (filho direto do editor) que contém o nó; texto solto direto no
  // editor (acontece depois de apagar tudo) é embrulhado num <div> antes
  private lineOf(node: Node): HTMLElement {
    let top = node;
    while (top.parentNode !== this.el) top = top.parentNode!;

    if (top instanceof HTMLElement && BLOCK_TAGS.has(top.tagName)) return top;

    const line = document.createElement('div');
    let start: ChildNode = top as ChildNode;
    while (start.previousSibling && !this.isBlock(start.previousSibling)) start = start.previousSibling;
    this.el.insertBefore(line, start);
    while (line.nextSibling && !this.isBlock(line.nextSibling)) line.append(line.nextSibling);
    return line;
  }

  // Texto <-> DOM

  private render(text: string) {
    const nodes = text.split('\n').map((line) => {
      const id = imageIdOf(line);
      return id === null ? this.textLine(line) : this.imageBlock(this.attachments.url(id), id);
    });

    // imagem no fim: deixa uma linha embaixo pra poder escrever
    if (nodes.at(-1)?.classList.contains('desc-image')) nodes.push(this.textLine(''));

    this.el.replaceChildren(...nodes);
  }

  private serialize() {
    const lines: string[] = [];
    let loose = ''; // texto solto direto no editor, fora de um <div>
    let hasLoose = false;

    const flush = () => {
      if (hasLoose) lines.push(stripLastNewline(loose));
      loose = '';
      hasLoose = false;
    };

    this.el.childNodes.forEach((node) => {
      if (isImageBlock(node)) {
        flush();
        const id = node.dataset['id'];
        if (id) lines.push(imageToken(Number(id))); // imagem ainda subindo fica de fora
      } else if (this.isBlock(node)) {
        flush();
        lines.push(stripLastNewline(textOf(node)));
      } else {
        loose += textOf(node);
        hasLoose = true;
      }
    });
    flush();

    return lines.join('\n');
  }

  private textLine(text: string) {
    const line = document.createElement('div');
    if (text) line.textContent = text;
    else line.append(document.createElement('br'));
    return line;
  }

  private imageBlock(src: string, id: number | null) {
    const block = document.createElement('div');
    block.className = 'desc-image';
    block.contentEditable = 'false';
    if (id !== null) block.dataset['id'] = String(id);

    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.draggable = false;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'desc-image-remove';
    remove.tabIndex = -1;
    remove.setAttribute('aria-label', t('Remover imagem'));
    remove.innerHTML = '<span class="material-symbols-outlined">close</span>';

    block.append(img, remove);
    return block;
  }

  private isBlock(node: Node) {
    return node instanceof HTMLElement && BLOCK_TAGS.has(node.tagName);
  }

  private isBlankLine(line: HTMLElement) {
    return !line.querySelector('.desc-image') && stripLastNewline(textOf(line)) === '';
  }

  private updateEmpty() {
    this.isEmpty.set(!this.el.querySelector('.desc-image') && !this.serialize().trim());
  }
}

function isImageBlock(node: Node): node is HTMLElement {
  return node instanceof HTMLElement && node.classList.contains('desc-image');
}

// texto de um nó, com <br> e blocos internos virando quebra de linha
function textOf(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node as Text).data.replace(/ /g, ' ');
  if (!(node instanceof HTMLElement) || node.classList.contains('desc-image')) return '';
  if (node.tagName === 'BR') return '\n';

  let text = '';
  node.childNodes.forEach((child) => {
    if (child instanceof HTMLElement && BLOCK_TAGS.has(child.tagName)) {
      if (text && !text.endsWith('\n')) text += '\n';
      text += stripLastNewline(textOf(child)) + '\n';
    } else {
      text += textOf(child);
    }
  });
  return text;
}

// o <br> no fim de uma linha é só o "segura altura" do navegador, não uma linha a mais
function stripLastNewline(text: string) {
  return text.endsWith('\n') ? text.slice(0, -1) : text;
}
