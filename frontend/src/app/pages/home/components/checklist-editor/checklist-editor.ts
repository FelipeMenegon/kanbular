import { Component, computed, input, model, signal } from '@angular/core';
import { ChecklistItem, MAX_CHECKLIST_ITEMS, MAX_CHECKLIST_TEXT } from '../../../../shared/models/task';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';

// Os passos de uma tarefa. Faz parte do rascunho da janela: vale no "Salvar",
// como o título e a descrição.
@Component({
  selector: 'app-checklist-editor',
  imports: [TranslatePipe],
  template: `
    @if (items().length) {
      <div class="progress">
        <span>{{ done() }}/{{ items().length }}</span>
        <progress i18n-aria-label aria-label="Itens feitos" [max]="items().length" [value]="done()"></progress>
      </div>

      <ul>
        @for (item of items(); track $index; let i = $index) {
          <li [class.done]="item.done">
            <input
              type="checkbox"
              [attr.aria-label]="'Feito: {text}' | t: { text: item.text }"
              [checked]="item.done"
              [disabled]="disabled()"
              (change)="change(i, { done: !item.done })"
            />
            <input
              #text
              class="text"
              [attr.aria-label]="'Item {number}' | t: { number: i + 1 }"
              [maxLength]="maxText"
              [value]="item.text"
              [readOnly]="disabled()"
              (input)="change(i, { text: text.value })"
              (blur)="removeIfEmpty(i)"
              (keydown.enter)="$event.preventDefault(); text.blur()"
            />
            @if (!disabled()) {
              <button type="button" [attr.aria-label]="'Tirar {text}' | t: { text: item.text }" (click)="remove(i)">
                <span class="material-symbols-outlined" aria-hidden="true">close</span>
              </button>
            }
          </li>
        }
      </ul>
    }

    @if (!disabled() && items().length < maxItems) {
      <input
        #field
        class="ui-input"
        i18n-placeholder
        placeholder="Adicionar um item"
        i18n-aria-label
        aria-label="Adicionar um item à checklist"
        autocomplete="off"
        [maxLength]="maxText"
        [value]="next()"
        (input)="next.set(field.value)"
        (keydown.enter)="$event.preventDefault(); add(field)"
        (blur)="add(field)"
      />
    } @else if (!items().length) {
      <p class="none" i18n>Nenhum item</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 8px;
    }

    .progress {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      font-variant-numeric: tabular-nums;
      color: var(--text-muted);
    }

    progress {
      flex: 1;
      height: 6px;
      overflow: hidden;
      appearance: none;
      background-color: var(--surface-sunken);
      border: none;
      border-radius: 3px;

      &::-webkit-progress-bar {
        background-color: transparent;
      }

      &::-webkit-progress-value {
        background-color: var(--accent);
        border-radius: 3px;
        transition: width 0.2s ease;
      }

      &::-moz-progress-bar {
        background-color: var(--accent);
        border-radius: 3px;
      }
    }

    ul {
      display: grid;
      gap: 2px;
      list-style: none;
    }

    li {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    input[type='checkbox'] {
      flex-shrink: 0;
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
      cursor: pointer;

      &:disabled {
        cursor: not-allowed;
      }
    }

    .text {
      flex: 1;
      min-width: 0;
      height: 34px;
      padding: 0 8px;
      font: inherit;
      font-size: 14px;
      color: var(--text);
      text-overflow: ellipsis;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 8px;
      outline: none;

      &:hover:not(:read-only) {
        background-color: var(--surface-hover);
      }

      &:focus:not(:read-only) {
        background-color: var(--surface);
        border-color: var(--accent-text);
        box-shadow: 0 0 0 3px var(--accent-ring);
      }
    }

    .done .text {
      color: var(--text-muted);
      text-decoration: line-through;
    }

    button {
      display: grid;
      place-items: center;
      width: 30px;
      height: 30px;
      color: var(--text-muted);
      background: none;
      border: none;
      border-radius: 8px;
      cursor: pointer;

      &:hover {
        color: var(--text);
        background-color: var(--surface-hover);
      }

      &:focus-visible {
        outline: 2px solid var(--accent-text);
      }

      span {
        font-size: 18px;
      }
    }

    .none {
      font-size: 13px;
      color: var(--text-muted);
    }

    @media (pointer: coarse) {
      .text,
      .ui-input {
        font-size: 16px; // evita o zoom automático do iPhone ao focar
      }
    }
  `,
})
export class ChecklistEditor {
  readonly items = model.required<ChecklistItem[]>();
  readonly disabled = input(false);

  protected readonly maxItems = MAX_CHECKLIST_ITEMS;
  protected readonly maxText = MAX_CHECKLIST_TEXT;

  protected readonly next = signal('');
  protected readonly done = computed(() => this.items().filter((item) => item.done).length);

  // Enter adiciona e deixa o campo pronto pro próximo; sair do campo também
  protected add(field: HTMLInputElement) {
    const text = this.next().trim();
    this.next.set('');
    field.value = ''; // antes de o Angular ter visto o texto, ele não limparia o campo
    if (text) this.items.update((items) => [...items, { text, done: false }]);
  }

  protected change(index: number, change: Partial<ChecklistItem>) {
    this.items.update((items) => items.map((item, i) => (i === index ? { ...item, ...change } : item)));
  }

  protected remove(index: number) {
    this.items.update((items) => items.filter((_, i) => i !== index));
  }

  protected removeIfEmpty(index: number) {
    if (!this.items()[index]?.text.trim()) this.remove(index);
  }
}
