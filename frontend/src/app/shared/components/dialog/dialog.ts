import { AfterViewInit, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { TranslatePipe } from '../../i18n/translate.pipe';

// Janela simples (confirmar, editar pouca coisa). O <dialog> do navegador já prende o foco e fecha no Esc.
// O corpo vem de quem usa; sem "action", só tem o botão de fechar.
@Component({
  selector: 'app-dialog',
  imports: [TranslatePipe],
  template: `
    <dialog #dialog aria-labelledby="dialog-title" (cancel)="cancel($event)">
      <form (submit)="$event.preventDefault(); confirmed.emit()">
        <h2 id="dialog-title">{{ heading() }}</h2>
        <p class="subtitle">{{ subtitle() }}</p>

        <div class="body"><ng-content /></div>

        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }

        <div class="actions">
          <button type="button" class="ui-button" [disabled]="busy()" (click)="closed.emit()">
            {{ (action() ? 'Cancelar' : 'Fechar') | t }}
          </button>
          @if (action()) {
            <button
              type="submit"
              class="ui-button"
              [class.primary]="!danger()"
              [class.danger]="danger()"
              [disabled]="busy() || disabled()"
            >
              {{ action() }}
            </button>
          }
        </div>
      </form>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(440px, calc(100vw - 32px));
      margin: auto;
      padding: 22px 24px;
      color: var(--text);
      background-color: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      box-shadow: var(--shadow-modal);
    }

    dialog::backdrop {
      background-color: var(--overlay);
      backdrop-filter: blur(4px);
    }

    h2 {
      font-size: 18px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }

    .subtitle {
      margin-top: 2px;
      font-size: 13px;
      color: var(--text-muted);
      overflow-wrap: anywhere;
    }

    .body {
      display: grid;
      gap: 12px;
      margin-top: 18px;
      font-size: 14px;
      line-height: 1.5;
    }

    .error {
      margin-top: 12px;
      font-size: 13px;
      color: var(--high);
    }

    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 20px;
    }
  `,
})
export class Dialog implements AfterViewInit {
  readonly heading = input.required<string>();
  readonly subtitle = input('');
  readonly action = input('');
  readonly danger = input(false);
  readonly disabled = input(false);
  readonly busy = input(false);
  readonly error = input('');

  readonly confirmed = output<void>();
  readonly closed = output<void>();

  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  ngAfterViewInit() {
    this.dialog().nativeElement.showModal();
  }

  protected cancel(event: Event) {
    event.preventDefault();
    if (!this.busy()) this.closed.emit();
  }
}
