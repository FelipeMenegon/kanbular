
import { Component, inject, signal } from '@angular/core';
import { CdkDragDrop, CdkDragEnd, CdkDragStart, DragDropModule } from '@angular/cdk/drag-drop';
import { DragSwing } from './drag-swing';
import { TaskComponent } from '../task/task';
import { TaskService } from '../../../../shared/services/task.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { Modaltask } from '../modaltask/modaltask';
import { Taskdetail } from '../taskdetail/taskdetail';
import { Task } from '../../../../shared/models/task';

type SortOrder = 'newest' | 'oldest' | 'manual';

// as quatro colunas do quadro, na ordem da tela. "tone" escolhe a cor da
// coluna (bolinha e contador), a mesma do quadro da tela de login.
const COLUMNS: { status: Task['status']; label: string; tone: string }[] = [
  { status: 'backlog', label: 'Backlog', tone: 'backlog' },
  { status: 'todo', label: 'Abertos', tone: 'todo' },
  { status: 'in-progress', label: 'Em Andamento', tone: 'doing' },
  { status: 'done', label: 'Concluído', tone: 'done' },
];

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
    '(document:keydown.escape)': 'showSortMenu.set(null)',
  },
})
export class Kanban {

  public taskService = inject(TaskService);
  public projects = inject(ProjectService);

  readonly columns = COLUMNS;
  readonly sortOptions = SORT_OPTIONS;

  showSortMenu = signal<string | null>(null);

  // no touch, o dedo precisa ficar parado 250ms em cima da task pra começar a arrastar.
  // Se mexer antes disso é tratado como rolagem normal (das colunas ou da página).
  // Sem isso, deslizar o dedo pra trocar de coluna arrastaria a task junto.
  readonly dragStartDelay = { touch: 250, mouse: 0 };

  sortOrders = signal<Record<Task['status'], SortOrder>>({
    backlog: 'newest',
    todo: 'newest',
    'in-progress': 'newest',
    done: 'newest'
  });

  sortedTasks(status: Task['status']) {
    return this.sortTasks(
      this.taskService.tasks().filter((task) => task.status === status),
      this.sortOrders()[status],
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

  drop(event: CdkDragDrop<Task[]>, newStatus: Task['status']) {
    const task: Task = event.item.data;

    // o índice do drop é relativo ao que está na tela (ordenado por data e/ou filtrado
    // pela busca), não às posições salvas. Por isso a ordem que o usuário está vendo
    // vira a nova ordem manual da coluna, com a task inserida onde foi solta.
    // (precisa ser calculado ANTES de trocar a coluna pra 'manual')
    const visible = this.sortedTasks(newStatus).filter((t) => t.id !== task.id);
    const column = this.sortTasks(
      this.taskService.tasks().filter((t) => t.status === newStatus && t.id !== task.id),
      this.sortOrders()[newStatus],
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

  setSortOrder(order: SortOrder, status: Task['status']) {
    this.sortOrders.update(current => ({
      ...current,
      [status]: order
    }));

    this.showSortMenu.set(null);
  }

  // clique dentro de algum menu/botão de ordenar não conta como "fora"
  closeSortMenuOnOutsideClick(event: PointerEvent) {
    const target = event.target as Element | null;
    if (!target?.closest('.sort-container')) this.showSortMenu.set(null);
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

  onTaskDragStarted(event: CdkDragStart) {
    this.dragged = true;
    this.onDragStarted();
    this.swing.start(event.event);
  }

  onTaskDragReleased() {
    this.swing.stop();
  }

  // task que acabou de pousar: a linha da direita volta do cinza pra cor da
  // coluna nova (animação "stripe-land" em task.scss)
  landingTaskId = signal<number | null>(null);
  private landingTimer?: ReturnType<typeof setTimeout>;

  onTaskDragEnded(event: CdkDragEnd<Task>) {
    this.onDragEnded();

    // soltou na mesma coluna: o card continua sendo o mesmo elemento, então a
    // classe entra já, antes da tela ser desenhada (senão a cor piscaria por um
    // instante). Em outra coluna o Angular cria um card novo, que já nasce com ela.
    event.source.element.nativeElement.classList.add('landing');
    this.landingTaskId.set(event.source.data.id);

    // depois da animação tira a classe, pra ela poder tocar de novo no próximo drop
    clearTimeout(this.landingTimer);
    this.landingTimer = setTimeout(() => this.landingTaskId.set(null), 600);
  }

  ngOnDestroy() {
    this.swing.stop();
    clearTimeout(this.landingTimer);
  }

  openTask(task: Task) {
    if (this.dragged) return;
    this.taskService.openEditModal(task);
  }
}
