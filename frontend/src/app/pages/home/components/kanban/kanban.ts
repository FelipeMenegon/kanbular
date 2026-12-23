
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragEnter,
  CdkDragSortEvent,
  CdkDragStart,
  CdkDropList,
  DragDropModule,
} from '@angular/cdk/drag-drop';
import { DragSwing } from './drag-swing';
import { TaskComponent } from '../task/task';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { BoardService } from '../../../../shared/services/board.service';
import { TaskService } from '../../../../shared/services/task.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { Modaltask } from '../modaltask/modaltask';
import { Taskdetail } from '../taskdetail/taskdetail';
import { Task } from '../../../../shared/models/task';
import { MoveTarget } from '../../../../shared/models/board-state';
import {
  BoardColumn,
  ColumnSort,
  MAX_COLUMN_NAME,
  MAX_COLUMNS,
  canEditColumns,
} from '../../../../shared/models/project';

// quantos rostinhos de quem está online cabem no topo; o resto vira "+N"
const FACE_LIMIT = 5;

// um lugar no quadro: a coluna e a posição nela, contando de cima
interface Place {
  column: BoardColumn;
  index: number;
}

const samePlace = (a: Place, b: Place | null) =>
  a.column.key === b?.column.key && a.index === b.index;

// opções do menu "⋯" de cada coluna
const SORT_OPTIONS: { value: ColumnSort; label: string; hint: string }[] = [
  { value: 'newest', label: 'Mais recentes', hint: 'As criadas por último no topo' },
  { value: 'oldest', label: 'Mais antigas', hint: 'As criadas primeiro no topo' },
  { value: 'manual', label: 'Manual', hint: 'Na ordem em que você arrastou' },
];

@Component({
  imports: [Avatar, Dialog, TaskComponent, Modaltask, Taskdetail, DragDropModule],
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
  public board = inject(BoardService);
  private toast = inject(ToastService);

  // as colunas do quadro; enquanto ele carrega, as que vieram com o projeto
  readonly columns = computed(
    () => this.board.view()?.columns ?? this.projects.active()?.columns ?? [],
  );

  // as colunas do projeto principal são fixas, e membro comum não mexe nelas
  readonly isMain = computed(() => this.projects.active()?.isMain ?? false);
  readonly editable = computed(() => {
    const project = this.projects.active();
    return !!project && canEditColumns(project);
  });

  // quem é quem no projeto, pro rostinho do responsável no card
  private readonly people = computed(
    () => new Map(this.projects.active()?.people.map((person) => [person.userId, person])),
  );

  assigneeOf(task: Task) {
    return task.assigneeId === null ? null : (this.people().get(task.assigneeId) ?? null);
  }

  // cópia travada de um template: só o dono destrava
  readonly canUnlock = computed(() => {
    const project = this.projects.active();
    return !!project?.tasksLocked && project.role === 'owner';
  });
  readonly unlocking = signal<'closed' | 'asking' | 'saving'>('closed');

  async unlock() {
    const id = this.projects.activeProjectId();
    if (id === null) return;
    this.unlocking.set('saving');
    const ok = await this.projects.unlock(id);
    this.unlocking.set(ok ? 'closed' : 'asking');
  }

  // colunas em que eu só visualizo (o dono escolhe nas permissões)
  private readonly blocked = computed(
    () => new Set(this.projects.active()?.blockedColumnIds),
  );

  isBlocked(column: BoardColumn) {
    return this.blocked().has(column.id);
  }

  // quem mais está com o quadro aberto agora
  readonly faces = computed(() => this.board.others().slice(0, FACE_LIMIT));
  readonly hiddenFaces = computed(() => this.board.others().length - this.faces().length);
  readonly onlineNames = computed(() =>
    this.board
      .others()
      .map((person) => person.name)
      .join(', '),
  );
  readonly canAddColumn = computed(() => this.editable() && this.columns().length < MAX_COLUMNS);

  readonly sortOptions = SORT_OPTIONS;
  readonly maxColumnName = MAX_COLUMN_NAME;

  // menu "⋯" aberto (a Key da coluna)
  showSortMenu = signal<string | null>(null);

  // no touch, o dedo precisa ficar parado 250ms em cima da task pra começar a arrastar.
  // Se mexer antes disso é tratado como rolagem normal (das colunas ou da página).
  // Sem isso, deslizar o dedo pra trocar de coluna arrastaria a task junto.
  readonly dragStartDelay = { touch: 250, mouse: 0 };

  // as tasks da coluna, na ordenação salva nela
  tasksOf(column: BoardColumn): Task[] {
    return this.board.tasksByColumn().get(column.key) ?? [];
  }

  // o CDK só dispara o drop depois da animação da task pousando ($drop-time no scss),
  // então o contador atrasaria. Pra ele mudar na hora, "landing" guarda de onde a task
  // saiu e em qual coluna ela está agora, durante o arraste todo: assim que ela entra
  // numa coluna o número já muda, sem esperar soltar nem a animação.
  landing = signal<{ from: string; to: string } | null>(null);

  onListEntered({ container, currentIndex }: CdkDragEnter<BoardColumn>) {
    this.place = { column: container.data, index: currentIndex };
    this.landing.update((current) => (current ? { ...current, to: container.data.key } : current));
  }

  onListSorted({ container, currentIndex }: CdkDragSortEvent<BoardColumn>) {
    this.place = { column: container.data, index: currentIndex };
  }

  // onde a task que estou arrastando cairia agora, e de onde ela saiu
  private place: Place | null = null;
  private startPlace: Place | null = null;
  // onde ela caiu, já enviado ao servidor
  private sentPlace: Place | null = null;

  // quantidade mostrada no cabeçalho da coluna, já contando a task que está pousando
  columnCount(status: string, count: number) {
    const landing = this.landing();
    if (!landing || landing.from === landing.to) return count;
    if (landing.to === status) return count + 1;
    if (landing.from === status) return count - 1;
    return count;
  }

  // Soltou o mouse: envia na hora, sem esperar a animação do pouso. Assim quem
  // está com o quadro aberto vê a task chegar antes mesmo de ela pousar aqui.
  onTaskDragReleased(task: Task) {
    this.swing.stop();
    this.draggingId.set(null);
    if (this.place) this.send(task, this.place);
  }

  // A animação terminou: a tela, que estava parada durante o arraste, passa a
  // mostrar a task no lugar novo (e o que os outros fizeram enquanto isso).
  drop(event: CdkDragDrop<BoardColumn>) {
    this.landing.set(null);
    // por garantia: vale o lugar que o CDK diz que ela caiu
    this.send(event.item.data, { column: event.container.data, index: event.currentIndex });
    this.board.freeze(false);
  }

  // Manda ONDE a task caiu em relação às vizinhas ("antes da 12"), e não a
  // coluna inteira: assim, se outra pessoa mexeu na mesma coluna nesse meio
  // tempo, as duas mudanças valem.
  private send(task: Task, place: Place) {
    if (samePlace(place, this.sentPlace ?? this.startPlace)) return; // não mudou
    this.sentPlace = place;

    const others = this.tasksOf(place.column).filter((t) => t.id !== task.id);
    const target: MoveTarget = {
      status: place.column.key,
      beforeId: others[place.index]?.id,
      afterId: others[place.index - 1]?.id,
    };
    this.board
      .moveTask(task, target)
      .catch((error) => this.showError(error, 'Não foi possível mover a tarefa'));
  }

  // o CDK pergunta antes de deixar a task entrar na coluna (this = nada, por
  // isso é uma função guardada numa propriedade)
  readonly canEnter = (_drag: CdkDrag, list: CdkDropList<BoardColumn>) => !this.isBlocked(list.data);

  private showError(error: unknown, fallback: string) {
    this.toast.error(this.projects.apiMessage(error, fallback));
  }

  toggleSortMenu(column: string) {
    this.showSortMenu.update(current =>
      current === column ? null : column
    );
  }

  // a ordenação é da coluna: muda pra todo mundo que está no quadro
  setSort(column: BoardColumn, sort: ColumnSort) {
    this.showSortMenu.set(null);
    if (sort === column.sort) return;
    this.board
      .sortColumn(column, sort)
      .catch((error) => this.showError(error, 'Não foi possível mudar a ordenação'));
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

    // conta pros outros em qual task estou mexendo
    effect(() => {
      const dragging = this.draggingId();
      const open = this.taskService.editingTask()?.id ?? null;
      if (dragging !== null) this.board.setActivity(dragging, 'drag');
      else this.board.setActivity(open, open === null ? null : 'open');
    });

    // ouve as mudanças do quadro só enquanto ele está na tela
    this.board.watch(true);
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
    if (!name || name === column.name) return;
    this.board
      .renameColumn(column, name)
      .catch((error) => this.showError(error, 'Não foi possível alterar a coluna'));
  }

  // troca a coluna de lugar com a vizinha
  moveColumn(column: BoardColumn, step: -1 | 1) {
    this.showSortMenu.set(null);
    const ids = this.columns().map((c) => c.id);
    const from = ids.indexOf(column.id);
    const to = from + step;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];

    this.board
      .reorderColumns(column.projectId, ids)
      .catch((error) => this.showError(error, 'Não foi possível mover a coluna'));
  }

  askDelete(column: BoardColumn) {
    this.showSortMenu.set(null);
    this.deleteMode.set('move');
    this.moveTarget.set(this.columns().find((c) => c.key !== column.key)?.key ?? '');
    this.deletingKey.set(column.key);
  }

  async confirmDelete(column: BoardColumn, taskCount: number) {
    const moveTo = taskCount > 0 && this.deleteMode() === 'move' ? this.moveTarget() : null;
    this.deletingKey.set(null);

    try {
      await this.board.removeColumn(column, moveTo);
      this.toast.success('Coluna excluída');
    } catch (error) {
      this.showError(error, 'Não foi possível excluir a coluna');
    }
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
    this.board
      .addColumn(project.id, name, 'gray')
      .catch((error) => this.showError(error, 'Não foi possível criar a coluna'));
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

  // task que eu estou arrastando agora
  private readonly draggingId = signal<number | null>(null);

  onTaskDragStarted(event: CdkDragStart<Task>, column: BoardColumn) {
    const task = event.source.data;
    this.dragged = true;
    this.board.freeze(true);
    this.draggingId.set(task.id);
    this.startPlace = { column, index: this.tasksOf(column).findIndex((t) => t.id === task.id) };
    this.place = this.startPlace;
    this.sentPlace = null;
    this.landing.set({ from: column.key, to: column.key });
    this.onDragStarted();
    this.swing.start(event.event);
  }

  onTaskDragEnded() {
    this.onDragEnded();
    this.landing.set(null);
    // o CDK avisa "terminou" logo ANTES do drop, que ainda precisa da tela como
    // está. No fim da fila, serve só pro arraste que não chegou a cair em nada.
    queueMicrotask(() => this.board.freeze(false));
  }

  ngOnDestroy() {
    this.swing.stop();
    this.onDragEnded();
    document.removeEventListener('mouseup', this.onDragEnded);
    this.board.freeze(false);
    this.board.setActivity(null, null);
    this.board.watch(false);
  }

  openTask(task: Task) {
    if (this.dragged) return;
    this.taskService.openEditModal(task);
  }
}
