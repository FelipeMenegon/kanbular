import { Component, inject, output, signal } from '@angular/core';
import { ToastService } from '../../../shared/services/toast.service';
import { PagedList } from '../paged-list';
import {
  PanelProject,
  PanelService,
  formatDate,
  panelErrorMessage,
  plural,
} from '../panel.service';
import { Dialog } from '../../../shared/components/dialog/dialog';

@Component({
  selector: 'app-panel-projects',
  imports: [Dialog],
  styleUrl: './_panel-list.scss',
  template: `
    <div class="toolbar">
      <input
        #search
        type="search"
        class="ui-input"
        placeholder="Buscar por projeto, dono ou número"
        aria-label="Buscar projetos"
        (input)="list.search(search.value)"
      />
      <span class="count" aria-live="polite">{{ plural(list.total(), 'projeto') }}</span>
    </div>

    <ul class="list" [attr.aria-busy]="list.loading()">
      @for (project of list.items(); track project.id) {
        <li class="row">
          <div class="who">
            <strong>
              {{ project.name }}
              @if (project.isMain) {
                <span class="tag">Principal</span>
              }
            </strong>
            <span>#{{ project.id }} · {{ project.ownerName }} ({{ project.ownerEmail }})</span>
          </div>
          <div class="meta">
            <div>Criado em {{ date(project.createdAt) }}</div>
            <div>
              {{ plural(project.tasks, 'tarefa') }} · {{ plural(project.members, 'convidado') }}
            </div>
          </div>
          <div class="actions">
            <button
              type="button"
              class="ui-button ghost danger"
              [title]="
                project.isMain ? 'O principal só sai junto com a conta' : 'Excluir o projeto'
              "
              [attr.aria-label]="'Excluir ' + project.name"
              [disabled]="project.isMain"
              (click)="ask(project)"
            >
              <span class="material-symbols-outlined" aria-hidden="true">delete</span>
            </button>
          </div>
        </li>
      } @empty {
        <li class="empty" [class.error-text]="list.error()">
          {{ list.loading() ? 'Carregando…' : list.error() || 'Nenhum projeto encontrado.' }}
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

    @if (deleting(); as project) {
      <app-dialog
        heading="Excluir projeto"
        [subtitle]="project.name + ', de ' + project.ownerName"
        action="Excluir para sempre"
        [danger]="true"
        [busy]="busy()"
        [error]="error()"
        (confirmed)="remove(project)"
        (closed)="deleting.set(null)"
      >
        <p>
          Apaga o projeto ({{ plural(project.tasks, 'tarefa') }}) para todos. Não dá para desfazer.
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
  protected readonly plural = plural;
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
      this.toast.success('Projeto excluído');
      this.changed.emit();
      await this.list.refresh();
    } catch (error) {
      this.error.set(panelErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
