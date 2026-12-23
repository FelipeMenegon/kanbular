import { Component, inject, signal } from '@angular/core';
import { ToastService } from '../../../shared/services/toast.service';
import { PagedList } from '../paged-list';
import {
  PanelTemplate,
  PanelService,
  formatDate,
  panelErrorMessage,
  plural,
} from '../panel.service';
import { Dialog } from '../../../shared/components/dialog/dialog';

@Component({
  selector: 'app-panel-templates',
  imports: [Dialog],
  styleUrl: './_panel-list.scss',
  template: `
    <div class="toolbar">
      <input
        #search
        type="search"
        class="ui-input"
        placeholder="Buscar por template, dono ou número"
        aria-label="Buscar templates"
        (input)="list.search(search.value)"
      />
      <span class="count" aria-live="polite">{{ plural(list.total(), 'template') }}</span>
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
            <div>Publicado em {{ date(template.createdAt) }}</div>
            <div>
              {{ plural(template.uses, 'uso') }} · {{ plural(template.likes, 'curtida') }} ·
              {{ plural(template.comments, 'comentário') }}
            </div>
          </div>
          <div class="actions">
            <button
              type="button"
              class="ui-button ghost danger"
              title="Excluir o template"
              [attr.aria-label]="'Excluir ' + template.title"
              (click)="ask(template)"
            >
              <span class="material-symbols-outlined" aria-hidden="true">delete</span>
            </button>
          </div>
        </li>
      } @empty {
        <li class="empty" [class.error-text]="list.error()">
          {{ list.loading() ? 'Carregando…' : list.error() || 'Nenhum template encontrado.' }}
        </li>
      }
    </ul>

    @if (list.lastPage() > 0) {
      <nav class="pages" aria-label="Páginas">
        <button
          type="button"
          class="ui-button"
          [disabled]="list.page() === 0"
          (click)="list.goTo(list.page() - 1)"
        >
          Anterior
        </button>
        Página {{ list.page() + 1 }} de {{ list.lastPage() + 1 }}
        <button
          type="button"
          class="ui-button"
          [disabled]="list.page() === list.lastPage()"
          (click)="list.goTo(list.page() + 1)"
        >
          Próxima
        </button>
      </nav>
    }

    @if (deleting(); as template) {
      <app-dialog
        heading="Excluir template"
        [subtitle]="template.title + ', de ' + template.ownerName"
        action="Excluir para sempre"
        [danger]="true"
        [busy]="busy()"
        [error]="error()"
        (confirmed)="remove(template)"
        (closed)="deleting.set(null)"
      >
        <p>Sai do Marketplace com as curtidas e os comentários. As cópias já feitas continuam.</p>
      </app-dialog>
    }
  `,
})
export class PanelTemplates {
  private panel = inject(PanelService);
  private toast = inject(ToastService);

  protected readonly date = formatDate;
  protected readonly plural = plural;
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
      this.toast.success('Template excluído');
      await this.list.refresh();
    } catch (error) {
      this.error.set(panelErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
