import { Component, inject, output, signal } from '@angular/core';
import { ToastService } from '../../../shared/services/toast.service';
import { PagedList } from '../paged-list';
import {
  PanelProject,
  PanelService,
  formatDate,
  panelErrorMessage,
} from '../panel.service';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

@Component({
  selector: 'app-panel-projects',
  imports: [Dialog, TranslatePipe],
  styleUrl: './_panel-list.scss',
  template: `
    <div class="toolbar">
      <input
        #search
        type="search"
        class="ui-input"
        i18n-placeholder
        placeholder="Buscar por projeto, dono ou número"
        i18n-aria-label
        aria-label="Buscar projetos"
        (input)="list.search(search.value)"
      />
      <span class="count" aria-live="polite">{{ (list.total() === 1 ? '{count} projeto' : '{count} projetos') | t: { count: list.total() } }}</span>
    </div>

    <ul class="list" [attr.aria-busy]="list.loading()">
      @for (project of list.items(); track project.id) {
        <li class="row">
          <div class="who">
            <strong>
              {{ project.name }}
              @if (project.isMain) {
                <span class="tag" i18n>Principal</span>
              }
            </strong>
            <span>#{{ project.id }} · {{ project.ownerName }} ({{ project.ownerEmail }})</span>
          </div>
          <div class="meta">
            <div i18n>Criado em {{ date(project.createdAt) }}</div>
            <div>
              {{ (project.tasks === 1 ? '{count} tarefa' : '{count} tarefas') | t: { count: project.tasks } }} · {{ (project.members === 1 ? '{count} convidado' : '{count} convidados') | t: { count: project.members } }}
            </div>
          </div>
          <div class="actions">
            <button
              type="button"
              class="ui-button ghost danger"
              [title]="
                (project.isMain ? 'O principal só sai junto com a conta' : 'Excluir o projeto') | t
              "
              [attr.aria-label]="'Excluir {name}' | t: { name: project.name }"
              [disabled]="project.isMain"
              (click)="ask(project)"
            >
              <span class="material-symbols-outlined" aria-hidden="true">delete</span>
            </button>
          </div>
        </li>
      } @empty {
        <li class="empty" [class.error-text]="list.error()">
          {{ list.loading() ? ('Carregando…' | t) : list.error() || ('Nenhum projeto encontrado.' | t) }}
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

    @if (deleting(); as project) {
      <app-dialog
        i18n-heading
        heading="Excluir projeto"
        [subtitle]="'{name}, de {owner}' | t: { name: project.name, owner: project.ownerName }"
        i18n-action
        action="Excluir para sempre"
        [danger]="true"
        [busy]="busy()"
        [error]="error()"
        (confirmed)="remove(project)"
        (closed)="deleting.set(null)"
      >
        <p i18n>
          Apaga o projeto ({{ (project.tasks === 1 ? '{count} tarefa' : '{count} tarefas') | t: { count: project.tasks } }}) para todos. Não dá para desfazer.
        </p>
      </app-dialog>
    }
  `,
})
export class PanelProjects {
  private panel = inject(PanelService);
  private toast = inject(ToastService);

  readonly changed = output<void>();

  protected readonly date = formatDate;
  protected readonly list = new PagedList(this.panel.projects);
  protected readonly deleting = signal<PanelProject | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected ask(project: PanelProject) {
    this.error.set('');
    this.deleting.set(project);
  }

  protected async remove(project: PanelProject) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.panel.deleteProject(project.id);
      this.deleting.set(null);
      this.toast.success(t('Projeto excluído'));
      this.changed.emit();
      await this.list.refresh();
    } catch (error) {
      this.error.set(panelErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
