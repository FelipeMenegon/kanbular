import { BoardColumn, ColumnSort, localColumn } from './project';
import { Task } from './task';

// O estado do quadro, em funções puras (recebem o estado e devolvem outro, sem
// mexer em nada por fora). Quem guarda os valores é o BoardService.
//
// A tela é sempre: CONFIRMADO + PENDENTES
// - confirmado: o que o servidor já gravou, na versão "version";
// - pendentes: o que EU fiz e ainda não teve resposta (Change).
// Assim a minha mudança aparece na hora e, se o servidor recusar, basta tirar
// ela da lista: as mudanças dos outros que chegaram no meio continuam lá.

// como o servidor manda uma task: a data vem em texto (JSON não tem data)
export type TaskJson = Omit<Task, 'createdAt'> & { createdAt: string };

// GET /api/projects/{id}/board
export interface BoardSnapshot {
  projectId: number;
  version: number;
  columns: BoardColumn[];
  tasks: TaskJson[];
}

// o que mudou no quadro: é a resposta de toda mudança e também o aviso ao vivo
export interface BoardEvent {
  projectId: number;
  version: number; // cada mudança do projeto soma 1
  tasks: TaskJson[]; // novas ou editadas, inteiras
  moves: { id: number; status: string; position: number }[]; // só mudaram de lugar
  removed: number[];
  columns: BoardColumn[] | null; // null = nenhuma coluna mudou
}

export interface BoardState {
  projectId: number;
  version: number;
  columns: BoardColumn[];
  tasks: Task[];
}

export type TaskFields = Pick<
  Task,
  'title' | 'description' | 'priority' | 'assigneeId' | 'labels' | 'checklist'
>;

// onde a task foi solta: logo antes de uma, logo depois de outra, ou (append)
// no fim da coluna sem mexer na ordenação dela
export interface MoveTarget {
  status: string;
  beforeId?: number;
  afterId?: number;
  append?: boolean;
}

// uma mudança minha esperando resposta
export type Change =
  | { kind: 'edit'; taskId: number; fields: Partial<TaskFields> }
  | { kind: 'move'; taskId: number; target: MoveTarget }
  | { kind: 'sort'; columnId: number; sort: ColumnSort }
  | { kind: 'rename'; columnId: number; name: string }
  | { kind: 'reorder'; columnIds: number[] };

// ---------- o que vem do servidor ----------

export function parseTask(json: TaskJson): Task {
  return { ...json, createdAt: new Date(json.createdAt) };
}

// Aproveita os objetos que não mudaram: o Angular compara por referência, então
// só os cards das tasks que mudaram de verdade são redesenhados.
export function fromSnapshot(snapshot: BoardSnapshot, previous: BoardState | null): BoardState {
  const before = new Map(previous?.tasks.map((task) => [task.id, task]));
  return {
    projectId: snapshot.projectId,
    version: snapshot.version,
    columns: snapshot.columns.map(localColumn),
    tasks: snapshot.tasks.map((json) => {
      const old = before.get(json.id);
      const task = parseTask(json);
      return old && sameTask(old, task) ? old : task;
    }),
  };
}

function sameTask(a: Task, b: Task) {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.priority === b.priority &&
    a.status === b.status &&
    a.position === b.position &&
    a.assigneeId === b.assigneeId &&
    sameValue(a.labels, b.labels) &&
    sameValue(a.checklist, b.checklist)
  );
}

// listas vindas do JSON: o conteúdo é que importa, não o objeto
export function sameValue(a: unknown, b: unknown) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

export function applyEvent(state: BoardState, event: BoardEvent): BoardState {
  const changed = new Map(event.tasks.map((json) => [json.id, parseTask(json)]));
  const moved = new Map(event.moves.map((move) => [move.id, move]));
  const removed = new Set(event.removed);

  const tasks: Task[] = [];
  for (const old of state.tasks) {
    if (removed.has(old.id)) continue;
    let task = changed.get(old.id) ?? old;
    const move = moved.get(old.id);
    if (move) task = { ...task, status: move.status, position: move.position };
    tasks.push(task);
    changed.delete(old.id);
  }
  tasks.push(...changed.values()); // as que sobraram são novas

  return {
    projectId: state.projectId,
    version: event.version,
    columns: event.columns?.map(localColumn) ?? state.columns,
    tasks,
  };
}

// Aplica os avisos na ordem das versões. Um que chegou adiantado (a versão 7
// antes da 6) espera em "waiting"; um repetido ou velho é ignorado.
export function receive(
  state: BoardState,
  events: BoardEvent[],
): { state: BoardState; waiting: BoardEvent[] } {
  const waiting: BoardEvent[] = [];
  for (const event of [...events].sort((a, b) => a.version - b.version)) {
    if (event.version <= state.version) continue;
    if (event.version === state.version + 1) state = applyEvent(state, event);
    else waiting.push(event);
  }
  return { state, waiting };
}

// ---------- ordem das tasks na coluna ----------

// a mesma conta do servidor (TaskService.OrderOfAsync)
export function sortTasks(tasks: Task[], sort: ColumnSort): Task[] {
  const byDate = (a: Task, b: Task) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id;

  return [...tasks].sort((a, b) => {
    if (sort === 'newest') return byDate(b, a);
    if (sort === 'oldest') return byDate(a, b);
    return a.position - b.position || a.id - b.id;
  });
}

// as tasks de cada coluna (pela Key), já na ordem da tela
export function groupTasks(state: BoardState): Map<string, Task[]> {
  const groups = new Map<string, Task[]>(state.columns.map((column) => [column.key, []]));
  for (const task of state.tasks) groups.get(task.status)?.push(task);
  for (const column of state.columns) {
    groups.set(column.key, sortTasks(groups.get(column.key)!, column.sort));
  }
  return groups;
}

// ---------- minhas mudanças, antes da resposta ----------

const POSITION_STEP = 65_536; // TaskRules.PositionStep no backend

export function applyChange(state: BoardState, change: Change): BoardState {
  switch (change.kind) {
    case 'edit':
      return withTasks(state, (task) => (task.id === change.taskId ? { ...task, ...change.fields } : task));
    case 'sort':
      return withColumn(state, change.columnId, { sort: change.sort });
    case 'rename':
      return withColumn(state, change.columnId, { name: change.name });
    case 'reorder': {
      // uma coluna criada nesse meio tempo não está na lista: fica no fim
      const place = (column: BoardColumn) => {
        const index = change.columnIds.indexOf(column.id);
        return index < 0 ? Infinity : index;
      };
      return { ...state, columns: [...state.columns].sort((a, b) => place(a) - place(b) || a.position - b.position) };
    }
    case 'move':
      return applyMove(state, change.taskId, change.target);
  }
}

// Só precisa deixar a ordem certa na tela: os números definitivos vêm na
// resposta. Se a task ou a coluna já não existem, não muda nada.
function applyMove(state: BoardState, taskId: number, target: MoveTarget): BoardState {
  const column = state.columns.find((c) => c.key === target.status);
  if (!column || !state.tasks.some((task) => task.id === taskId)) return state;

  const others = state.tasks.filter((task) => task.status === column.key && task.id !== taskId);

  if (target.append) {
    const last = Math.max(-POSITION_STEP, ...others.map((task) => task.position));
    return withTasks(state, (task) =>
      task.id === taskId ? { ...task, status: column.key, position: last + POSITION_STEP } : task,
    );
  }

  const order = sortTasks(others, column.sort).map((task) => task.id);
  order.splice(indexIn(order, target), 0, taskId);

  // renumera a coluna inteira: aqui é só memória, não custa nada
  const position = new Map(order.map((id, index) => [id, index * POSITION_STEP]));
  const moved = withTasks(state, (task) => {
    const next = position.get(task.id);
    if (next === undefined || (next === task.position && task.status === column.key)) return task;
    return { ...task, status: column.key, position: next };
  });
  return withColumn(moved, column.id, { sort: 'manual' });
}

function indexIn(order: number[], { beforeId, afterId }: MoveTarget) {
  const before = beforeId === undefined ? -1 : order.indexOf(beforeId);
  if (before >= 0) return before;
  const after = afterId === undefined ? -1 : order.indexOf(afterId);
  return after >= 0 ? after + 1 : order.length;
}

function withTasks(state: BoardState, change: (task: Task) => Task): BoardState {
  return { ...state, tasks: state.tasks.map(change) };
}

function withColumn(state: BoardState, id: number, change: Partial<BoardColumn>): BoardState {
  return {
    ...state,
    columns: state.columns.map((column) => (column.id === id ? { ...column, ...change } : column)),
  };
}
