import { Component, inject, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { REPORT_REASONS } from '../../../shared/models/template';
import { ToastService } from '../../../shared/services/toast.service';
import { PagedList } from '../paged-list';
import { PanelReport, PanelService, formatDate, panelErrorMessage } from '../panel.service';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

const REASONS = new Map<PanelReport['reason'], string>([
  ...REPORT_REASONS.map(({ value, label }) => [value, label] as const),
  ['automatic', t('O filtro pediu para conferir')],
]);

// As denúncias do Marketplace, da mais antiga pra mais nova. Resolver é excluir o
// que foi denunciado ou ignorar: nos dois casos a denúncia sai da lista.
@Component({
  selector: 'app-panel-reports',
  imports: [Dialog, RouterLink, TranslatePipe],
  styleUrl: './_panel-list.scss',
  styles: `
    // aqui o texto inteiro importa: é por ele que se decide
    .who strong,
    .who span {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
  template: `
    <div class="toolbar">
      <input
        #search
        type="search"
        class="ui-input"
        i18n-placeholder
        placeholder="Buscar por template, autor ou número"
        i18n-aria-label
        aria-label="Buscar denúncias"
        (input)="list.search(search.value)"
      />
      <span class="count" aria-live="polite">{{ (list.total() === 1 ? '{count} denúncia' : '{count} denúncias') | t: { count: list.total() } }}</span>
    </div>

    <ul class="list" [attr.aria-busy]="list.loading()">
      @for (report of list.items(); track report.id) {
        <li class="row">
          <div class="who">
            <strong>{{ reasons.get(report.reason) }}</strong>
            @if (report.details) {
              <span>{{ report.reason === 'automatic' ? report.details : '“' + report.details + '”' }}</span>
            }
            <span>
              {{ (report.commentId === null ? 'Template de {author}' : 'Comentário de {author}') | t: { author: report.author } }}
              ({{ report.authorEmail }}): {{ report.comment ?? report.templateSummary }}
            </span>
          </div>
          <div class="meta">
            <div>#{{ report.id }} · {{ date(report.createdAt) }}</div>
            <div>
              {{
                report.reason === 'automatic' ? ('Por filtro automático' | t) : report.reporter ? ('Por {name}' | t: { name: report.reporter }) : ('Por uma conta excluída' | t)
              }}
            </div>
            <a [routerLink]="['/marketplace', report.templateId]" target="_blank">{{ report.templateTitle }}</a>
          </div>
          <div class="actions">
            <button
              type="button"
              class="ui-button ghost"
              i18n-title
              title="Ignorar a denúncia"
              [attr.aria-label]="'Ignorar a denúncia {id}' | t: { id: report.id }"
              [disabled]="busy()"
              (click)="dismiss(report)"
            >
              <span class="material-symbols-outlined" aria-hidden="true">check</span>
            </button>
            <button
              type="button"
              class="ui-button ghost danger"
              i18n-title
              title="Excluir o que foi denunciado"
              [attr.aria-label]="'Excluir o que a denúncia {id} aponta' | t: { id: report.id }"
              [disabled]="busy()"
              (click)="ask(report)"
            >
              <span class="material-symbols-outlined" aria-hidden="true">delete</span>
            </button>
          </div>
        </li>
      } @empty {
        <li class="empty" [class.error-text]="list.error()">
          {{ list.loading() ? ('Carregando…' | t) : list.error() || ('Nenhuma denúncia esperando.' | t) }}
        </li>
      }
    </ul>

    @if (list.lastPage() > 0) {
      <nav class="pages" i18n-aria-label aria-label="Páginas">
        <button
          type="button"
          class="ui-button"
          [disabled]="list.page() === 0"
          (click)="list.goTo(list.page() - 1)"
          i18n
        >
          Anterior
        </button>
        <ng-container i18n>Página {{ list.page() + 1 }} de {{ list.lastPage() + 1 }}</ng-container>
        <button
          type="button"
          class="ui-button"
          [disabled]="list.page() === list.lastPage()"
          (click)="list.goTo(list.page() + 1)"
          i18n
        >
          Próxima
        </button>
      </nav>
    }

    @if (deleting(); as report) {
      <app-dialog
        [heading]="(report.commentId === null ? 'Excluir template' : 'Excluir comentário') | t"
        [subtitle]="'De {name}' | t: { name: report.author }"
        i18n-action
        action="Excluir para sempre"
        [danger]="true"
        [busy]="busy()"
        [error]="error()"
        (confirmed)="remove(report)"
        (closed)="deleting.set(null)"
      >
        <p>{{ report.comment ?? report.templateTitle }}</p>
      </app-dialog>
    }
  `,
})
export class PanelReports {
  private panel = inject(PanelService);
  private toast = inject(ToastService);

  readonly changed = output<void>();

  protected readonly reasons = REASONS;
  protected readonly date = formatDate;
  protected readonly list = new PagedList(this.panel.reports);
  protected readonly deleting = signal<PanelReport | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected ask(report: PanelReport) {
    this.error.set('');
    this.deleting.set(report);
  }

  // as outras denúncias da mesma coisa somem junto
  protected remove(report: PanelReport) {
    return this.resolve(
      () =>
        report.commentId === null
          ? this.panel.deleteTemplate(report.templateId)
          : this.panel.deleteComment(report.commentId),
      report.commentId === null ? t('Template excluído') : t('Comentário excluído'),
    );
  }

  protected async dismiss(report: PanelReport) {
    await this.resolve(() => this.panel.dismissReport(report.id), t('Denúncia ignorada'));
    if (this.error()) this.toast.error(this.error());
  }

  private async resolve(action: () => Promise<void>, done: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
      this.deleting.set(null);
      this.toast.success(done);
      this.changed.emit();
      await this.list.refresh();
    } catch (error) {
      this.error.set(panelErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
