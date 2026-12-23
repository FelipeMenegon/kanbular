import { Component, inject, signal } from '@angular/core';
import { ToastService } from '../../../shared/services/toast.service';
import { PagedList } from '../paged-list';
import {
  PanelTemplate,
  PanelService,
  formatDate,
  panelErrorMessage,
} from '../panel.service';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

@Component({
  selector: 'app-panel-templates',
  imports: [Dialog, TranslatePipe],
  styleUrl: './_panel-list.scss',
  template: `
    <div class="toolbar">
      <input
        #search
        type="search"
        class="ui-input"
        i18n-placeholder
        placeholder="Buscar por template, dono ou número"
        i18n-aria-label
        aria-label="Buscar templates"
        (input)="list.search(search.value)"
      />
      <span class="count" aria-live="polite">{{ (list.total() === 1 ? '{count} template' : '{count} templates') | t: { count: list.total() } }}</span>
    </div>

    <ul class="list" [attr.aria-busy]="list.loading()">
      @for (template of list.items(); track template.id) {
        <li class="row">
          <div class="who">
            <strong>{{ template.title }}</strong>
            <span>{{ template.summary }}</span>
            <span>#{{ template.id }} · {{ template.ownerName }} ({{ template.ownerEmail }})</span>
          </div>
          <div class="meta">
            <div i18n>Publicado em {{ date(template.createdAt) }}</div>
            <div>
              {{ (template.uses === 1 ? '{count} uso' : '{count} usos') | t: { count: template.uses } }} · {{ (template.likes === 1 ? '{count} curtida' : '{count} curtidas') | t: { count: template.likes } }} ·
              {{ (template.comments === 1 ? '{count} comentário' : '{count} comentários') | t: { count: template.comments } }}
            </div>
          </div>
          <div class="actions">
            <button
              type="button"
              class="ui-button ghost danger"
              i18n-title
              title="Excluir o template"
              [attr.aria-label]="'Excluir {title}' | t: { title: template.title }"
              (click)="ask(template)"
            >
              <span class="material-symbols-outlined" aria-hidden="true">delete</span>
            </button>
          </div>
        </li>
      } @empty {
        <li class="empty" [class.error-text]="list.error()">
          {{ list.loading() ? ('Carregando…' | t) : list.error() || ('Nenhum template encontrado.' | t) }}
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

    @if (deleting(); as template) {
      <app-dialog
        i18n-heading
        heading="Excluir template"
        [subtitle]="'{title}, de {owner}' | t: { title: template.title, owner: template.ownerName }"
        i18n-action
        action="Excluir para sempre"
        [danger]="true"
        [busy]="busy()"
        [error]="error()"
        (confirmed)="remove(template)"
        (closed)="deleting.set(null)"
      >
        <p i18n>Sai do Marketplace com as curtidas e os comentários. As cópias já feitas continuam.</p>
      </app-dialog>
    }
  `,
})
export class PanelTemplates {
  private panel = inject(PanelService);
  private toast = inject(ToastService);

  protected readonly date = formatDate;
  protected readonly list = new PagedList(this.panel.templates);
  protected readonly deleting = signal<PanelTemplate | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected ask(template: PanelTemplate) {
    this.error.set('');
    this.deleting.set(template);
  }

  protected async remove(template: PanelTemplate) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.panel.deleteTemplate(template.id);
      this.deleting.set(null);
      this.toast.success(t('Template excluído'));
      await this.list.refresh();
    } catch (error) {
      this.error.set(panelErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
