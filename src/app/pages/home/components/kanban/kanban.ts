
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CdkDragDrop, CdkDragStart, DragDropModule } from '@angular/cdk/drag-drop';
import { DragSwing } from './drag-swing';
import { TaskComponent } from '../task/task';
import { TaskService } from '../../../../shared/services/task.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { Modaltask } from '../modaltask/modaltask';
import { Taskdetail } from '../taskdetail/taskdetail';
import { Task } from '../../../../shared/models/task';
import {
  BoardColumn,
  MAX_COLUMN_NAME,
  MAX_COLUMNS,
} from '../../../../shared/models/project';

type SortOrder = 'newest' | 'oldest' | 'manual';

// opções do menu "⋯" de cada coluna
const SORT_OPTIONS: { value: SortOrder; label: string; hint: string }[] = [
  { value: 'newest', label: 'Mais recentes', hint: 'As criadas por último no topo' },
  { value: 'oldest', label: 'Mais antigas', hint: 'As criadas primeiro no topo' },
  { value: 'manual', label: 'Manual', hint: 'Na ordem em que você arrastou' },
];

@Component({
  imports: [TaskComponent, Modaltask, Taskdetail, DragDropModule],
  selector: 'app-kanban',
  styleUrl: './kanban.scss',
  templateUrl: './kanban.html',
  // "host" escuta eventos na página toda: clicar fora do menu ou apertar Esc fecha ele
  host: {
    '(document:pointerdown)': 'closeSortMenuOnOutsideClick($event)',
    '(document:keydown.escape)': 'closeColumnEditors()',
  },
})
export class Kanban {

  public taskService = inject(TaskService);
  public projects = inject(ProjectService);
  private toast = inject(ToastService);

  // as colunas vêm do projeto aberto (o principal tem sempre as 4 padrão)
  readonly columns = computed(() => this.projects.active()?.columns ?? []);

  // as colunas do projeto principal são fixas
  readonly editable = computed(() => this.projects.active()?.isMain === false);
  readonly canAddColumn = computed(() => this.editable() && this.columns().length < MAX_COLUMNS);

  readonly sortOptions = SORT_OPTIONS;
  readonly maxColumnName = MAX_COLUMN_NAME;

  // menu "⋯" aberto (a Key da coluna)
  showSortMenu = signal<string | null>(null);

  // no touch, o dedo precisa ficar parado 250ms em cima da task pra começar a arrastar.
  // Se mexer antes disso é tratado como rolagem normal (das colunas ou da página).
  // Sem isso, deslizar o dedo pra trocar de coluna arrastaria a task junto.
  readonly dragStartDelay = { touch: 250, mouse: 0 };

  // ordenação de cada coluna (pela Key); a que não está aqui usa "Mais recentes"
  sortOrders = signal<Record<string, SortOrder>>({});

  sortOrder(status: string): SortOrder {
    return this.sortOrders()[status] ?? 'newest';
  }

  sortedTasks(status: string) {
    return this.sortTasks(
      this.taskService.tasks().filter((task) => task.status === status),
      this.sortOrder(status),
    );
  }

  private sortTasks(tasks: Task[], order: SortOrder) {
    return [...tasks].sort((a, b) => {
      if (order === 'manual') {
        return a.position - b.position;
      }

      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();

      return order === 'newest'
        ? dateB - dateA
        : dateA - dateB;
    });
  }

  // o CDK só dispara o drop depois da animação da task pousando ($drop-time no scss),
  // então o contador atrasaria. Pra ele mudar na hora em que o usuário solta a task,
  // guardamos a coluna em que ela está durante o arraste e, ao soltar, "landing"
  // diz de onde ela saiu e onde vai cair até o drop de verdade chegar.
  private dragFrom: string | null = null;
  private dragOver: string | null = null;
  landing = signal<{ from: string; to: string } | null>(null);

  onListEntered(status: string) {
    this.dragOver = status;
  }

  // quantidade mostrada no cabeçalho da coluna, já contando a task que está pousando
  columnCount(status: string, count: number) {
    const landing = this.landing();
    if (!landing || landing.from === landing.to) return count;
    if (landing.to === status) return count + 1;
    if (landing.from === status) return count - 1;
    return count;
  }

  drop(event: CdkDragDrop<Task[]>, newStatus: string) {
    this.landing.set(null);
    const task: Task = event.item.data;

    // o índice do drop é relativo ao que está na tela (ordenado por data e/ou filtrado
    // pela busca), não às posições salvas. Por isso a ordem que o usuário está vendo
    // vira a nova ordem manual da coluna, com a task inserida onde foi solta.
    // (precisa ser calculado ANTES de trocar a coluna pra 'manual')
    const visible = this.sortedTasks(newStatus).filter((t) => t.id !== task.id);
    const column = this.sortTasks(
      this.taskService.tasks().filter((t) => t.status === newStatus && t.id !== task.id),
      this.sortOrder(newStatus),
    );

    column.splice(this.realDropIndex(visible, column, event.currentIndex), 0, task);

    this.sortOrders.update(current => ({
      ...current,
      [newStatus]: 'manual'
    }));

    this.taskService.reorderColumn(
      task.id,
      newStatus,
      column.map((t) => t.id),
    );
  }

  // com a busca ativa a coluna mostra só parte das tasks, então o índice do drop
  // precisa ser traduzido pro índice na coluna completa (na mesma ordenação)
  private realDropIndex(visible: Task[], column: Task[], visibleIndex: number) {
    const target = visible[visibleIndex];
    if (target) return column.findIndex((t) => t.id === target.id);

    const last = visible.at(-1);
    return last ? column.findIndex((t) => t.id === last.id) + 1 : column.length;
  }

  toggleSortMenu(column: string) {
    this.showSortMenu.update(current =>
      current === column ? null : column
    );
  }

  setSortOrder(order: SortOrder, status: string) {
    this.sortOrders.update(current => ({
      ...current,
      [status]: order
    }));

    this.showSortMenu.set(null);
  }

  // clique dentro de algum menu/botão de ordenar não conta como "fora"
  // (o mesmo vale pro "Adicionar coluna" do header)
  closeSortMenuOnOutsideClick(event: PointerEvent) {
    const target = event.target as Element | null;
    if (!target?.closest('.sort-container')) this.showSortMenu.set(null);
    if (!target?.closest('.add-column-container')) this.addingColumn.set(false);
  }

  // ---------- editar colunas (fora do projeto principal) ----------

  // coluna com o nome virando campo de texto (a Key dela)
  renamingKey = signal<string | null>(null);
  private renameInput = viewChild<ElementRef<HTMLInputElement>>('renameInput');

  // formulário "Adicionar coluna" aberto
  addingColumn = signal(false);
  private addInput = viewChild<ElementRef<HTMLInputElement>>('addInput');

  // confirmação de exclusão aberta dentro da coluna (a Key dela)
  deletingKey = signal<string | null>(null);
  // o que fazer com as tasks da coluna excluída
  deleteMode = signal<'move' | 'delete'>('move');
  moveTarget = signal('');

  constructor() {
    // o campo aparece já com o foco (e o nome selecionado, pra digitar por cima)
    effect(() => this.renameInput()?.nativeElement.select());
    effect(() => this.addInput()?.nativeElement.focus());

    // trocou de projeto: fecha o que estava aberto nas colunas do anterior
    effect(() => {
      this.projects.activeProjectId();
      this.closeColumnEditors();
    });
  }

  // Esc fecha o menu, a renomeação, a confirmação e o "Adicionar coluna"
  closeColumnEditors() {
    this.showSortMenu.set(null);
    this.renamingKey.set(null);
    this.deletingKey.set(null);
    this.addingColumn.set(false);
  }

  startRename(column: BoardColumn) {
    if (!this.editable()) return;
    this.showSortMenu.set(null);
    this.renamingKey.set(column.key);
  }

  // Enter ou sair do campo salva; nome vazio ou igual não muda nada
  commitRename(column: BoardColumn, value: string) {
    if (this.renamingKey() !== column.key) return; // já cancelado (Esc)
    this.renamingKey.set(null);

    const name = value.trim();
    if (name && name !== column.name) this.projects.updateColumn(column, name, column.color);
  }

  askDelete(column: BoardColumn) {
    this.showSortMenu.set(null);
    this.deleteMode.set('move');
    this.moveTarget.set(this.columns().find((c) => c.key !== column.key)?.key ?? '');
    this.deletingKey.set(column.key);
  }

  confirmDelete(column: BoardColumn, taskCount: number) {
    const moveTo = taskCount > 0 && this.deleteMode() === 'move' ? this.moveTarget() : null;
    this.deletingKey.set(null);

    this.projects.removeColumn(column, moveTo).subscribe({
      next: () => {
        this.taskService.applyColumnRemoval(column.projectId, column.key, moveTo);
        this.toast.success('Coluna excluída');
      },
      error: (error) =>
        this.toast.error(this.projects.apiMessage(error, 'Não foi possível excluir a coluna')),
    });
  }

  // Enter cria a coluna e deixa o campo aberto pra criar outra; vazio fecha
  submitNewColumn(input: HTMLInputElement) {
    const project = this.projects.active();
    const name = input.value.trim();
    if (!project || !name) {
      this.addingColumn.set(false);
      return;
    }

    // as colunas não têm mais cor na tela, mas o backend ainda guarda uma
    this.projects.addColumn(project.id, name, 'gray');
    input.value = '';
    if (this.columns().length + 1 >= MAX_COLUMNS) this.addingColumn.set(false);
  }

  ngOnInit() {
    document.addEventListener('mouseup', this.onDragEnded);
  }

  onDragStarted() {
    document.body.classList.add('is-dragging');
  }

  onDragEnded() {
    document.body.classList.remove('is-dragging');
  }

  // o click dispara depois de soltar a task (no touch, às vezes numa task separada,
  // depois de um setTimeout). Por isso a flag só é zerada no próximo toque/clique,
  // e não por tempo: qualquer click que vier depois de um drag é ignorado.
  private dragged = false;

  onTaskPointerDown() {
    this.dragged = false;
  }

  // balanço da task arrastada (ver drag-swing.ts)
  private swing = new DragSwing();

  onTaskDragStarted(event: CdkDragStart, status: string) {
    this.dragged = true;
    this.dragFrom = status;
    this.dragOver = status;
    this.onDragStarted();
    this.swing.start(event.event);
  }

  onTaskDragReleased() {
    this.swing.stop();
    if (this.dragFrom && this.dragOver) {
      this.landing.set({ from: this.dragFrom, to: this.dragOver });
    }
  }

  onTaskDragEnded() {
    this.onDragEnded();
    this.landing.set(null);
  }

  ngOnDestroy() {
    this.swing.stop();
  }

  openTask(task: Task) {
    if (this.dragged) return;
    this.taskService.openEditModal(task);
  }
}
