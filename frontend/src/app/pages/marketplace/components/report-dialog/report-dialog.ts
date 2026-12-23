import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { REPORT_REASONS, ReportReason, TEMPLATE_LIMITS } from '../../../../shared/models/template';
import { TemplateService } from '../../../../shared/services/template.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { t } from '../../../../shared/i18n/translate';

// Denunciar um template ou um comentário. Quem administra vê no painel.
@Component({
  selector: 'app-report-dialog',
  imports: [Dialog, TranslatePipe],
  template: `
    <app-dialog
      [heading]="(commentId() === null ? 'Denunciar template' : 'Denunciar comentário') | t"
      [subtitle]="subject()"
      [action]="(sending() ? 'Enviando…' : 'Denunciar') | t"
      [disabled]="!valid()"
      [busy]="sending()"
      [error]="error()"
      (confirmed)="send()"
      (closed)="closed.emit()"
    >
      <fieldset>
        <legend i18n>Qual é o problema?</legend>
        @for (option of reasons; track option.value) {
          <label class="reason">
            <input
              type="radio"
              name="report-reason"
              [checked]="reason() === option.value"
              (change)="reason.set(option.value)"
            />
            {{ option.label }}
          </label>
        }
      </fieldset>

      <label class="details">
        <span i18n>
          Detalhes
          <small>{{ (reason() === 'other' ? '(Conte o que aconteceu)' : '(Opcional)') | t }}</small>
        </span>
        <textarea
          #field
          class="ui-input"
          rows="3"
          [maxLength]="maxLength"
          [required]="reason() === 'other'"
          (input)="details.set(field.value)"
        ></textarea>
      </label>

      <p class="note" i18n>Quem publicou não fica sabendo que foi você.</p>
    </app-dialog>
  `,
  styles: `
    fieldset {
      display: grid;
      gap: 2px;
      border: none;
    }

    legend,
    .details span {
      margin-bottom: 6px;
      font-size: 13px;
      font-weight: 600;
    }

    small {
      font-weight: 400;
      color: var(--text-muted);
    }

    .reason {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 34px;
      cursor: pointer;
    }

    input[type='radio'] {
      width: 16px;
      height: 16px;
      accent-color: var(--accent);
    }

    .details {
      display: grid;
    }

    textarea.ui-input {
      height: auto;
      padding: 10px 12px;
      line-height: 1.45;
      resize: vertical;
    }

    .note {
      font-size: 13px;
      color: var(--text-muted);
    }

    // evita o zoom automático do iPhone ao focar o campo (fonte < 16px)
    @media (pointer: coarse) {
      .reason {
        min-height: 44px;
      }

      textarea.ui-input {
        font-size: 16px;
      }
    }
  `,
})
export class ReportDialog {
  private templates = inject(TemplateService);
  private toast = inject(ToastService);

  readonly templateId = input.required<number>();
  readonly commentId = input<number | null>(null); // null = o template
  readonly subject = input.required<string>();
  readonly closed = output<void>();

  protected readonly reasons = REPORT_REASONS;
  protected readonly maxLength = TEMPLATE_LIMITS.report;

  protected readonly reason = signal<ReportReason | null>(null);
  protected readonly details = signal('');
  protected readonly sending = signal(false);
  protected readonly error = signal('');

  // "outro motivo" sozinho não diz nada pra quem vai analisar
  protected readonly valid = computed(
    () => this.reason() !== null && (this.reason() !== 'other' || !!this.details().trim()),
  );

  protected async send() {
    const reason = this.reason();
    if (!reason || !this.valid() || this.sending()) return;

    this.sending.set(true);
    this.error.set('');
    try {
      await this.templates.report(this.templateId(), this.commentId(), reason, this.details().trim());
      this.closed.emit();
      this.toast.success(t('Denúncia enviada. Vamos analisar'));
    } catch (error) {
      this.error.set(this.templates.errorMessage(error, t('Não foi possível enviar a denúncia')));
    } finally {
      this.sending.set(false);
    }
  }
}
