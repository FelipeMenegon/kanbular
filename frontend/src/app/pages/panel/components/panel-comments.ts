import { Component, inject, signal } from '@angular/core';
import { ToastService } from '../../../shared/services/toast.service';
import { PagedList } from '../paged-list';
import {
  PanelComment,
  PanelService,
  formatDate,
  panelErrorMessage,
} from '../panel.service';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

@Component({
  selector: 'app-panel-comments',
  imports: [Dialog, TranslatePipe],
  styleUrl: './_panel-list.scss',
  template: `
    <div class="toolbar">
      <input
        #search
        type="search"
        class="ui-input"
        i18n-placeholder
        placeholder="Buscar por texto, autor ou número"
        i18n-aria-label
        aria-label="Buscar comentários"
        (input)="list.search(search.value)"
      />
      <span class="count" aria-live="polite">{{ (list.total() === 1 ? '{count} comentário' : '{count} comentários') | t: { count: list.total() } }}</span>
    </div>

    <ul class="list" [attr.aria-busy]="list.loading()">
      @for (comment of list.items(); track comment.id) {
        <li class="row">
          <div class="who">
            <strong>{{ comment.text }}</strong>
            <span>#{{ comment.id }} · {{ comment.authorName }} ({{ comment.authorEmail }})</span>
          </div>
          <div class="meta">
            <div>{{ date(comment.createdAt) }}</div>
            <div i18n>No template {{ comment.templateTitle }}</div>
          </div>
          <div class="actions">
            <button
              type="button"
              class="ui-button ghost danger"
              i18n-title
              title="Excluir o comentário"
              [attr.aria-label]="'Excluir comentário de {name}' | t: { name: comment.authorName }"
              (click)="ask(comment)"
            >
              <span class="material-symbols-outlined" aria-hidden="true">delete</span>
            </button>
          </div>
        </li>
      } @empty {
        <li class="empty" [class.error-text]="list.error()">
          {{ list.loading() ? ('Carregando…' | t) : list.error() || ('Nenhum comentário encontrado.' | t) }}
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

    @if (deleting(); as comment) {
      <app-dialog
        i18n-heading
        heading="Excluir comentário"
        [subtitle]="'De {name}' | t: { name: comment.authorName }"
        i18n-action
        action="Excluir para sempre"
        [danger]="true"
        [busy]="busy()"
        [error]="error()"
        (confirmed)="remove(comment)"
        (closed)="deleting.set(null)"
      >
        <p>{{ comment.text }}</p>
      </app-dialog>
    }
  `,
})
export class PanelComments {
  private panel = inject(PanelService);
  private toast = inject(ToastService);

  protected readonly date = formatDate;
  protected readonly list = new PagedList(this.panel.comments);
  protected readonly deleting = signal<PanelComment | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected ask(comment: PanelComment) {
    this.error.set('');
    this.deleting.set(comment);
  }

  protected async remove(comment: PanelComment) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.panel.deleteComment(comment.id);
      this.deleting.set(null);
      this.toast.success(t('Comentário excluído'));
      await this.list.refresh();
    } catch (error) {
      this.error.set(panelErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
