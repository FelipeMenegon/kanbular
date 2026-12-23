import { BoardEvent, BoardState, applyChange, applyEvent, fromSnapshot, groupTasks, receive } from './board-state';
import { BoardColumn, ColumnSort } from './project';
import { Task } from './task';

const column = (id: number, key: string, sort: ColumnSort = 'manual'): BoardColumn => ({
  id,
  projectId: 1,
  key,
  name: key,
  color: 'gray',
  position: id,
  sort,
});

const task = (id: number, status: string, position: number): Task => ({
  id,
  projectId: 1,
  title: `Task ${id}`,
  description: '',
  priority: 'low',
  status,
  createdAt: new Date(2026, 0, id), // id maior = mais nova
  position,
  assigneeId: null,
  labels: [],
  checklist: [],
});

const board = (sort: ColumnSort = 'manual'): BoardState => ({
  projectId: 1,
  version: 5,
  columns: [column(1, 'todo', sort), column(2, 'done')],
  tasks: [task(1, 'todo', 0), task(2, 'todo', 10), task(3, 'todo', 20), task(4, 'done', 0)],
});

const event = (version: number, change: Partial<BoardEvent> = {}): BoardEvent => ({
  projectId: 1,
  version,
  tasks: [],
  moves: [],
  removed: [],
  columns: null,
  ...change,
});

const json = (t: Task) => ({ ...t, createdAt: t.createdAt.toISOString() });
const ids = (state: BoardState, key: string) => groupTasks(state).get(key)!.map((t) => t.id);

describe('board events', () => {
  it('adds, edits, moves and removes, keeping the untouched objects', () => {
    const before = board();
    const after = applyEvent(
      before,
      event(6, {
        tasks: [json({ ...task(2, 'todo', 10), title: 'Novo título' }), json(task(9, 'done', 5))],
        moves: [{ id: 1, status: 'done', position: 7 }],
        removed: [3],
      }),
    );

    expect(after.version).toBe(6);
    expect(ids(after, 'todo')).toEqual([2]);
    expect(ids(after, 'done')).toEqual([4, 9, 1]);
    expect(after.tasks.find((t) => t.id === 2)!.title).toBe('Novo título');
    expect(after.tasks.find((t) => t.id === 4)).toBe(before.tasks[3]);
  });

  it('ignores a repeated event', () => {
    const state = board();
    const result = receive(state, [event(5, { removed: [1] }), event(4, { removed: [2] })]);

    expect(result.state).toBe(state);
    expect(result.waiting).toEqual([]);
  });

  it('holds an early event until the missing one arrives', () => {
    const early = event(7, { moves: [{ id: 1, status: 'done', position: 99 }] });
    const first = receive(board(), [early]);
    expect(first.state.version).toBe(5);
    expect(first.waiting).toEqual([early]);

    const missing = event(6, { moves: [{ id: 1, status: 'done', position: -5 }] });
    const second = receive(first.state, [...first.waiting, missing]);
    expect(second.state.version).toBe(7);
    expect(second.waiting).toEqual([]);
    expect(ids(second.state, 'done')).toEqual([4, 1]); // valeu o mais novo
  });

  it('reuses the tasks that did not change when the board is loaded again', () => {
    const before = board();
    const after = fromSnapshot(
      {
        ...before,
        version: 9,
        tasks: before.tasks.map((t) => json(t.id === 1 ? { ...t, title: 'Outro' } : t)),
      },
      before,
    );

    expect(after.version).toBe(9);
    expect(after.tasks[0]).not.toBe(before.tasks[0]);
    expect(after.tasks[1]).toBe(before.tasks[1]);
  });
});

describe('task details', () => {
  it('notices a change in the labels or in the checklist', () => {
    const before = board();
    const [first, second] = before.tasks;
    const load = (tasks: Task[]) =>
      fromSnapshot({ ...before, version: 9, tasks: tasks.map(json) }, before).tasks;

    expect(load([{ ...first, labels: ['Bug'] }, second])[0]).not.toBe(first);
    expect(load([{ ...first, checklist: [{ text: 'A', done: true }] }, second])[0]).not.toBe(first);
    expect(load([first, second])[0]).toBe(first);
  });
});

describe('my changes before the answer', () => {
  it('drops a task right before the one below it', () => {
    const state = applyChange(board(), { kind: 'move', taskId: 4, target: { status: 'todo', beforeId: 2 } });

    expect(ids(state, 'todo')).toEqual([1, 4, 2, 3]);
    expect(ids(state, 'done')).toEqual([]);
  });

  it('uses the one above when the one below is gone', () => {
    const state = applyChange(board(), {
      kind: 'move',
      taskId: 4,
      target: { status: 'todo', beforeId: 999, afterId: 1 },
    });

    expect(ids(state, 'todo')).toEqual([1, 4, 2, 3]);
  });

  it('keeps the order on screen when a column sorted by date becomes manual', () => {
    const before = board('newest');
    expect(ids(before, 'todo')).toEqual([3, 2, 1]);

    const state = applyChange(before, { kind: 'move', taskId: 4, target: { status: 'todo', beforeId: 2 } });
    expect(state.columns[0].sort).toBe('manual');
    expect(ids(state, 'todo')).toEqual([3, 4, 2, 1]);
  });

  it('appends without changing the sort', () => {
    const state = applyChange(board('newest'), { kind: 'move', taskId: 4, target: { status: 'todo', append: true } });

    expect(state.columns[0].sort).toBe('newest');
    expect(ids(state, 'todo')).toEqual([4, 3, 2, 1]);
  });

  it('survives someone else changing the board in the middle', () => {
    const mine = { kind: 'move', taskId: 1, target: { status: 'done', afterId: 4 } } as const;

    // outra pessoa tirou a 2 e renomeou a 1 enquanto o meu movimento viajava
    const { state } = receive(board(), [
      event(6, { removed: [2] }),
      event(7, { tasks: [json({ ...task(1, 'todo', 0), title: 'Renomeada' })] }),
    ]);
    const screen = applyChange(state, mine);

    expect(ids(screen, 'done')).toEqual([4, 1]);
    expect(ids(screen, 'todo')).toEqual([3]);
    expect(screen.tasks.find((t) => t.id === 1)!.title).toBe('Renomeada');
  });

  it('reorders the columns, and a column created meanwhile stays at the end', () => {
    const before = board();
    const state = { ...before, columns: [...before.columns, column(3, 'new')] };
    const after = applyChange(state, { kind: 'reorder', columnIds: [2, 1] });

    expect(after.columns.map((c) => c.id)).toEqual([2, 1, 3]);
    expect(after.tasks).toBe(state.tasks);
  });

  it('does nothing when the task or the column no longer exist', () => {
    const state = board();

    expect(applyChange(state, { kind: 'move', taskId: 99, target: { status: 'todo' } })).toBe(state);
    expect(applyChange(state, { kind: 'move', taskId: 1, target: { status: 'nope' } })).toBe(state);
  });
});
