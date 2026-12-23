import { Component, booleanAttribute, computed, input, model, signal } from '@angular/core';
import { MAX_LABELS, MAX_LABEL_LENGTH } from '../../../../shared/models/task';
import { labelColor } from '../../../../shared/utils/task-details';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';

// Etiquetas da tarefa: escreve e aperta Enter (ou vírgula). O navegador sugere
// as que já existem no quadro, pra não nascer "Bug" e "bugs".
@Component({
  selector: 'app-label-editor',
  imports: [TranslatePipe],
  host: { '[class.inline]': 'inline()' },
  template: `
    @if (labels().length) {
      <ul i18n-aria-label aria-label="Etiquetas">
        @for (label of labels(); track label) {
          <li class="ui-label" [attr.data-color]="labelColor(label)">
            {{ label }}
            @if (!disabled()) {
              <button type="button" [attr.aria-label]="'Tirar a etiqueta {label}' | t: { label: label }" (click)="remove(label)">
                <span class="material-symbols-outlined" aria-hidden="true">close</span>
              </button>
            }
          </li>
        }
      </ul>
    }

    @if (!disabled() && labels().length < max) {
      <input
        #field
        class="ui-input"
        list="label-suggestions"
        [placeholder]="(inline() ? 'Adicionar' : 'Nova etiqueta') | t"
        i18n-aria-label
        aria-label="Nova etiqueta"
        autocomplete="off"
        [maxLength]="maxLength"
        [value]="text()"
        (input)="onInput(field)"
        (keydown.enter)="$event.preventDefault(); add(field)"
        (blur)="add(field)"
      />
      <datalist id="label-suggestions">
        @for (label of available(); track label) {
          <option [value]="label"></option>
        }
      </datalist>
    } @else if (!labels().length) {
      <p class="none" i18n>Nenhuma</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 8px;
    }

    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      list-style: none;
    }

    .ui-label {
      font-size: 12px;
    }

    button {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      margin: -5px -8px -5px -2px;
      color: var(--text-muted);
      background: none;
      border: none;
      border-radius: 6px;
      cursor: pointer;

      &:hover {
        color: var(--text);
      }

      &:focus-visible {
        outline: 2px solid var(--accent-text);
        outline-offset: -3px;
      }

      span {
        font-size: 14px;
      }
    }

    .ui-input {
      height: 34px;
      font-size: 13px;
    }

    // no meio de uma linha: o campo parece texto até a pessoa ir escrever
    :host(.inline) {
      gap: 4px;

      ul {
        padding: 5px 8px 0;
      }

      .ui-input {
        padding: 0 8px;

        &:not(:focus) {
          background-color: transparent;
          border-color: transparent;
        }

        &:hover:not(:focus) {
          background-color: var(--surface-hover);
        }
      }

      .none {
        padding: 8px;
      }
    }

    .none {
      font-size: 13px;
      color: var(--text-muted);
    }

    // evita o zoom automático do iPhone ao focar
    @media (pointer: coarse) {
      .ui-input {
        font-size: 16px;
      }

      // a altura das outras linhas
      :host(.inline) {
        .ui-input {
          height: 44px;
        }

        ul {
          padding-top: 10px;
        }
      }
    }
  `,
})
export class LabelEditor {
  readonly labels = model.required<string[]>();
  readonly suggestions = input<string[]>([]); // as do quadro
  readonly disabled = input(false);
  readonly inline = input(false, { transform: booleanAttribute });

  protected readonly max = MAX_LABELS;
  protected readonly maxLength = MAX_LABEL_LENGTH;
  protected readonly labelColor = labelColor;

  protected readonly text = signal('');
  protected readonly available = computed(() => this.suggestions().filter((label) => !this.has(label)));

  protected onInput(field: HTMLInputElement) {
    this.text.set(field.value);
    if (field.value.endsWith(',')) this.add(field);
  }

  // Enter, vírgula ou sair do campo: nada que foi escrito fica pra trás
  protected add(field: HTMLInputElement) {
    const label = this.text().replaceAll(',', '').trim();
    this.text.set('');
    // colou "Bug," de uma vez: pro Angular o texto nunca deixou de ser vazio
    field.value = '';
    if (!label || this.has(label) || this.labels().length >= MAX_LABELS) return;
    this.labels.update((labels) => [...labels, label]);
  }

  protected remove(label: string) {
    this.labels.update((labels) => labels.filter((l) => l !== label));
  }

  private has(label: string) {
    return this.labels().some((l) => l.toLowerCase() === label.toLowerCase());
  }
}
