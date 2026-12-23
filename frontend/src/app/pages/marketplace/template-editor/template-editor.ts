import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CoverPicker } from '../../../shared/components/cover-picker/cover-picker';
import { CoverPreview } from '../../../shared/components/cover-preview/cover-preview';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { FilterOption, FilterSelect } from '../../../shared/components/filter-select/filter-select';
import { PermissionToggle } from '../../../shared/components/permission-toggle/permission-toggle';
import {
  MAX_COLUMNS,
  MAX_COLUMN_NAME,
  ProjectColor,
  ProjectStyle,
} from '../../../shared/models/project';
import {
  TEMPLATE_CATEGORIES,
  TEMPLATE_LIMITS,
  TemplateCategory,
  TemplateTask,
} from '../../../shared/models/template';
import { AuthService } from '../../../shared/services/auth.service';
import { TemplateService } from '../../../shared/services/template.service';
import { ToastService } from '../../../shared/services/toast.service';
import { TaskDialog } from '../components/task-dialog/task-dialog';
import { TemplateTaskComponent } from '../components/template-task/template-task';
import {
  DraftColumn,
  DraftErrors,
  DraftTask,
  changeColumn,
  countTasks,
  defaultColumns,
  fromDraft,
  moveColumn,
  newColumn,
  newTask,
  placeTask,
  removeTask,
  toDraft,
  validateDraft,
} from './template-draft';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

// Montar um template do zero (/marketplace/new) ou editar um meu
// (/marketplace/5/edit). Nada vai pro servidor até publicar.
@Component({
  selector: 'app-template-editor',
  imports: [
    CdkDrag,
    CdkDropList,
    CdkDropListGroup,
    CdkScrollable,
    CoverPicker,
    CoverPreview,
    Dialog,
    FilterSelect,
    PermissionToggle,
    RouterLink,
    TaskDialog,
    TemplateTaskComponent,
    TranslatePipe,
  ],
  templateUrl: './template-editor.html',
  styleUrl: './template-editor.scss',
  host: {
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
})
export class TemplateEditor {
  private templates = inject(TemplateService);
  private toast = inject(ToastService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private injector = inject(Injector);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  // null = template novo
  protected readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id')) || null;

  protected readonly categories: FilterOption<TemplateCategory | ''>[] = TEMPLATE_CATEGORIES;
  protected readonly limits = TEMPLATE_LIMITS;
  protected readonly maxColumnName = MAX_COLUMN_NAME;
  protected readonly maxColumns = MAX_COLUMNS;
  // no touch, segurar 250ms começa a arrastar; antes disso é rolagem (kanban.ts)
  protected readonly dragStartDelay = { touch: 250, mouse: 0 };

  protected readonly title = signal('');
  protected readonly summary = signal('');
  protected readonly category = signal<TemplateCategory | ''>('');
  protected readonly color = signal<ProjectColor>('purple');
  protected readonly style = signal<ProjectStyle>('gradient');
  protected readonly allowNewTasks = signal(true);
  protected readonly columns = signal<DraftColumn[]>(defaultColumns());

  protected readonly state = signal<'loading' | 'ready' | 'error'>('ready');
  protected readonly saving = signal(false);

  protected readonly taskCount = computed(() => countTasks(this.columns()));
  protected readonly taskCounts = computed(() => this.columns().map((c) => c.tasks.length));
  protected readonly canAddColumn = computed(() => this.columns().length < MAX_COLUMNS);
  protected readonly canAddTask = computed(() => this.taskCount() < TEMPLATE_LIMITS.tasks);

  private readonly fields = computed(() => ({
    title: this.title(),
    summary: this.summary(),
    category: this.category(),
    color: this.color(),
    style: this.style(),
    allowNewTasks: this.allowNewTasks(),
  }));

  // os erros só aparecem depois de tentar publicar, e somem conforme se resolvem
  private readonly attempted = signal(false);
  protected readonly errors = computed<DraftErrors>(() =>
    this.attempted() ? validateDraft(this.fields(), this.columns()) : {},
  );

  // ---------- o que mudou ----------

  private readonly snapshot = computed(() =>
    JSON.stringify([this.fields(), fromDraft(this.columns())]),
  );
  private readonly saved = signal(this.snapshot());
  private readonly dirty = computed(() => this.snapshot() !== this.saved());

  constructor() {
    if (this.id !== null) this.load(this.id);
  }

  protected async load(id: number) {
    this.state.set('loading');
    try {
      const { card, columns } = await this.templates.get(id);
      if (!card.mine) {
        this.router.navigate(['/marketplace', id], { replaceUrl: true });
        return;
      }
      this.title.set(card.title);
      this.summary.set(card.summary);
      this.category.set(card.category);
      this.color.set(card.color);
      this.style.set(card.style);
      this.allowNewTasks.set(card.allowNewTasks);
      this.columns.set(toDraft(columns));
      this.saved.set(this.snapshot());
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }

  protected async publish() {
    if (this.saving()) return;

    this.attempted.set(true);
    if (Object.keys(this.errors()).length) {
      // leva até o primeiro campo com problema
      this.afterRender(() =>
        this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }

    this.saving.set(true);
    try {
      const { category, ...fields } = this.fields();
      const { card } = await this.templates.save(this.id, {
        ...fields,
        title: fields.title.trim(),
        summary: fields.summary.trim(),
        category: category as TemplateCategory, // validado acima
        columns: fromDraft(this.columns()),
      });
      this.saved.set(this.snapshot());
      this.toast.success(this.id === null ? t('Template publicado') : t('Template atualizado'));
      // no lugar do editor: o "voltar" não reabre o que já foi publicado
      this.router.navigate(['/marketplace', card.id], { replaceUrl: true });
    } catch (error) {
      this.toast.error(this.templates.errorMessage(error, t('Não foi possível publicar o template')));
    } finally {
      this.saving.set(false);
    }
  }

  // ---------- sair ----------

  protected readonly leaving = signal(false); // janela "Sair sem publicar?" aberta
  private answer?: (leave: boolean) => void;

  // usado pelo guard da rota (app.routes.ts)
  canLeave(): boolean | Promise<boolean> {
    // a sessão caiu e o app está indo pro login: não segura
    if (!this.dirty() || !this.auth.loggedIn()) return true;

    this.answer?.(false); // já tinha uma pergunta aberta: vale a nova
    this.leaving.set(true);
    return new Promise((resolve) => (this.answer = resolve));
  }

  protected answerLeave(leave: boolean) {
    this.leaving.set(false);
    this.answer?.(leave);
    this.answer = undefined;
  }

  // fechar ou recarregar a aba: quem pergunta é o navegador
  protected onBeforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty()) event.preventDefault();
  }

  // ---------- colunas ----------

  protected addColumn() {
    if (!this.canAddColumn()) return;
    const column = newColumn('');
    this.columns.update((columns) => [...columns, column]);
    this.afterRender(() => this.find(`[data-name="${column.id}"]`)?.focus());
  }

  protected renameColumn(id: number, name: string) {
    this.columns.update((columns) => changeColumn(columns, id, () => ({ name })));
  }

  protected moveColumn(id: number, step: -1 | 1) {
    this.columns.update((columns) => moveColumn(columns, id, step));
    // mover o elemento tira o foco dele; na ponta, o botão desse lado se desliga
    this.afterRender(() => {
      const same = this.find<HTMLButtonElement>(`[data-move="${id}:${step}"]`);
      (same?.disabled ? this.find(`[data-move="${id}:${-step}"]`) : same)?.focus();
    });
  }

  protected readonly deletingColumn = signal<DraftColumn | null>(null);

  // coluna vazia sai na hora; com tarefas, pergunta antes
  protected askDeleteColumn(column: DraftColumn) {
    if (column.tasks.length) this.deletingColumn.set(column);
    else this.deleteColumn(column);
  }

  protected deleteColumn(column: DraftColumn) {
    this.deletingColumn.set(null);
    this.columns.update((columns) => columns.filter((c) => c.id !== column.id));
  }

  // ---------- tarefas ----------

  protected readonly addingTo = signal<number | null>(null); // coluna com o campo aberto

  protected startAdding(columnId: number) {
    this.addingTo.set(columnId);
    this.afterRender(() => this.find('[data-new-task]')?.focus());
  }

  // Enter adiciona e deixa o campo aberto pra próxima; vazio fecha
  protected addTask(columnId: number, field: HTMLInputElement) {
    const title = field.value.trim();
    if (!title || !this.canAddTask()) {
      this.addingTo.set(null);
      return;
    }
    this.columns.update((columns) => placeTask(columns, newTask(title), columnId));
    field.value = '';
    if (!this.canAddTask()) this.addingTo.set(null);
  }

  // saiu do campo sem apertar Enter: o que estava escrito não se perde
  protected finishAdding(columnId: number, field: HTMLInputElement) {
    if (this.addingTo() !== columnId) return; // já fechado (Esc)
    if (field.value.trim()) this.addTask(columnId, field);
    this.addingTo.set(null);
  }

  protected readonly editing = signal<{ task: DraftTask; columnId: number } | null>(null);

  // o clique vem também depois de soltar uma tarefa arrastada: esse não abre nada
  private dragged = false;

  protected onTaskPointerDown() {
    this.dragged = false;
  }

  protected onDragStarted() {
    this.dragged = true;
  }

  protected openTask(task: DraftTask, columnId: number) {
    if (!this.dragged) this.editing.set({ task, columnId });
    this.dragged = false; // o próximo pode vir do teclado, sem pointerdown
  }

  protected saveTask(change: { task: TemplateTask; columnId: number }) {
    const editing = this.editing();
    this.editing.set(null);
    if (!editing) return;

    const task = { ...editing.task, ...change.task };
    this.columns.update((columns) =>
      change.columnId === editing.columnId
        ? changeColumn(columns, editing.columnId, (column) => ({
            tasks: column.tasks.map((t) => (t.id === task.id ? task : t)),
          }))
        : placeTask(columns, task, change.columnId),
    );
  }

  protected deleteTask() {
    const id = this.editing()?.task.id;
    this.editing.set(null);
    if (id !== undefined) this.columns.update((columns) => removeTask(columns, id));
  }

  protected drop(event: CdkDragDrop<number, number, DraftTask>) {
    this.columns.update((columns) =>
      placeTask(columns, event.item.data, event.container.data, event.currentIndex),
    );
  }

  // ---------- ajudantes ----------

  private find<T extends HTMLElement = HTMLElement>(selector: string) {
    return this.host.nativeElement.querySelector<T>(selector);
  }

  private afterRender(run: () => void) {
    afterNextRender(run, { injector: this.injector });
  }
}
