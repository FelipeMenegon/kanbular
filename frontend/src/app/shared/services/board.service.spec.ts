import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, filter, map } from 'rxjs';
import { BoardEvent, TaskJson } from '../models/board-state';
import { Project } from '../models/project';
import { AuthService, SessionUser } from './auth.service';
import { BoardService } from './board.service';
import { ProjectService } from './project.service';
import { RealtimeEvents, RealtimeService } from './realtime.service';

const COLUMNS = ['todo', 'done'].map((key, i) => ({
  id: i + 1,
  projectId: 7,
  key,
  name: key,
  color: 'gray' as const,
  position: i,
  sort: 'manual' as const,
}));

const PROJECT = {
  id: 7,
  name: 'Site',
  color: 'purple',
  style: 'solid',
  createdAt: '2026-12-01T00:00:00Z',
  isMain: true,
  fromTemplate: false,
  tasksLocked: false,
  columns: COLUMNS,
  role: 'owner',
  blockedColumnIds: [],
  people: [
    { userId: 1, name: 'Eu', role: 'owner' },
    { userId: 2, name: 'Ana', avatar: { initials: 'AS', color: 'teal', photo: null }, role: 'member' },
  ],
  invites: [],
} as unknown as Project;

const task = (id: number, status: string, position: number, title = `Task ${id}`): TaskJson => ({
  id,
  projectId: 7,
  title,
  description: '',
  priority: 'low',
  status,
  createdAt: '2026-12-01T00:00:00Z',
  position,
  assigneeId: null,
  labels: [],
  checklist: [],
});

const SNAPSHOT = {
  projectId: 7,
  version: 3,
  columns: COLUMNS,
  tasks: [task(1, 'todo', 0), task(2, 'todo', 10), task(3, 'done', 0)],
};

const event = (version: number, change: Partial<BoardEvent> = {}): BoardEvent => ({
  projectId: 7,
  version,
  tasks: [],
  moves: [],
  removed: [],
  columns: null,
  ...change,
});

// a conexão ao vivo de mentira: "receive" faz o papel do servidor avisando
class FakeRealtime {
  readonly connected = signal(true);
  readonly reconnected = new Subject<void>();
  readonly invoke = vi.fn((method: string): Promise<unknown> =>
    Promise.resolve(method === 'JoinBoard' ? { version: 3, people: [] } : undefined),
  );
  private readonly messages = new Subject<{ name: string; payload: unknown }>();

  on(name: string) {
    return this.messages.pipe(
      filter((m) => m.name === name),
      map((m) => m.payload),
    );
  }

  receive<Name extends keyof RealtimeEvents>(name: Name, payload: RealtimeEvents[Name]) {
    this.messages.next({ name, payload });
  }
}

describe('BoardService', () => {
  let board: BoardService;
  let http: HttpTestingController;
  let realtime: FakeRealtime;

  const BOARD_URL = '/api/projects/7/board';
  const ids = (key: string) => board.tasksByColumn().get(key)!.map((t) => t.id);
  const find = (id: number) => board.tasks().find((t) => t.id === id)!;

  // deixa os effects e as promessas terminarem
  async function settle() {
    TestBed.tick();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    TestBed.tick();
  }

  beforeEach(async () => {
    vi.useFakeTimers();
    localStorage.clear();
    realtime = new FakeRealtime();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RealtimeService, useValue: realtime },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).user.set({ id: 1 } as SessionUser);
    TestBed.inject(ProjectService);
    board = TestBed.inject(BoardService);

    await settle();
    http.expectOne('/api/projects').flush([PROJECT]);
    await settle();
    http.expectOne(BOARD_URL).flush(SNAPSHOT);
    board.watch(true);
    await settle();
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('shows what someone else did, and highlights it', () => {
    realtime.receive('BoardChanged', event(4, { moves: [{ id: 1, status: 'done', position: 5 }] }));

    expect(ids('todo')).toEqual([2]);
    expect(ids('done')).toEqual([3, 1]);
    expect(board.flashing().has(1)).toBe(true);

    vi.advanceTimersByTime(2000);
    expect(board.flashing().size).toBe(0);
  });

  it('moves on screen before the server answers, without highlighting my own move', async () => {
    board.moveTask(find(1), { status: 'done', beforeId: 3 });
    expect(ids('done')).toEqual([1, 3]);
    await settle();

    // o aviso ao vivo chega antes da resposta
    const answer = event(4, { moves: [{ id: 1, status: 'done', position: -9 }] });
    realtime.receive('BoardChanged', answer);
    expect(board.flashing().size).toBe(0);

    http.expectOne('/api/tasks/1/move').flush(answer);
    await settle();
    expect(ids('done')).toEqual([1, 3]);
    expect(find(1).position).toBe(-9); // a posição definitiva é a do servidor
  });

  it('undoes only my change when the server refuses it', async () => {
    const result = board.moveTask(find(1), { status: 'done' });
    const refused = vi.fn();
    result.catch(refused);
    await settle();
    realtime.receive('BoardChanged', event(4, { tasks: [task(2, 'todo', 10, 'Ana mudou')] }));

    http.expectOne('/api/tasks/1/move').flush(null, { status: 403, statusText: 'Forbidden' });
    await settle();

    expect(refused).toHaveBeenCalled();
    expect(ids('todo')).toEqual([1, 2]);
    expect(find(2).title).toBe('Ana mudou');
    http.expectOne(BOARD_URL).flush({ ...SNAPSHOT, version: 4 }); // confere como ficou
  });

  it('sends my changes one at a time, in order', async () => {
    board.moveTask(find(1), { status: 'done' });
    board.moveTask(find(1), { status: 'todo' });
    await settle();
    expect(ids('todo')).toEqual([2, 1]);

    // só um pedido por vez
    const first = http.expectOne('/api/tasks/1/move');
    expect(first.request.body.status).toBe('done');
    first.flush(event(4, { moves: [{ id: 1, status: 'done', position: 5 }] }));
    await settle();
    expect(ids('todo')).toEqual([2, 1]); // a resposta do 1º não faz a task "piscar" de volta

    http.expectOne('/api/tasks/1/move').flush(event(5, { moves: [{ id: 1, status: 'todo', position: 99 }] }));
    await settle();
    expect(ids('todo')).toEqual([2, 1]);
  });

  it('removes a task from the screen only when the server confirms', async () => {
    const result = board.removeTask(find(1));
    await settle();
    expect(ids('todo')).toEqual([1, 2]);

    const request = http.expectOne('/api/tasks/1');
    expect(request.request.method).toBe('DELETE');
    request.flush(event(4, { removed: [1] }));
    await result;
    expect(ids('todo')).toEqual([2]);
  });

  it('clears the assignee, instead of leaving the task as it was', async () => {
    board.editTask(find(1), { assigneeId: null, title: 'Sem dono' });
    await settle();

    // pra API, null quer dizer "não mexa"
    const request = http.expectOne('/api/tasks/1');
    expect(request.request.body).toEqual({ assigneeId: 0, title: 'Sem dono' });
    request.flush(event(4, { tasks: [task(1, 'todo', 0, 'Sem dono')] }));
    await settle();
  });

  it('keeps the loader long enough to be seen, and only for the first time', () => {
    expect(board.tasks()).toHaveLength(3); // já chegou
    expect(board.isLoading()).toBe(true);
    vi.advanceTimersByTime(1399);
    expect(board.isLoading()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(board.isLoading()).toBe(false);
  });

  it('holds what others do while I drag', () => {
    board.freeze(true);
    realtime.receive('BoardChanged', event(4, { removed: [2] }));
    expect(ids('todo')).toEqual([1, 2]);

    board.freeze(false);
    expect(ids('todo')).toEqual([1]);
  });

  it('loads the board again when an event got lost', async () => {
    realtime.receive('BoardChanged', event(5, { removed: [1] })); // e a 4?
    expect(ids('todo')).toEqual([1, 2]);

    vi.advanceTimersByTime(600);
    http.expectOne(BOARD_URL).flush({ ...SNAPSHOT, version: 5, tasks: SNAPSHOT.tasks.slice(1) });
    await settle();
    expect(ids('todo')).toEqual([2]);
  });

  it('catches up after the connection comes back', async () => {
    realtime.connected.set(false);
    await settle();
    realtime.invoke.mockResolvedValue({ version: 8, people: [] });
    realtime.connected.set(true);
    await settle();
    vi.advanceTimersByTime(1);

    http.expectOne(BOARD_URL).flush({ ...SNAPSHOT, version: 8, tasks: [] });
    await settle();
    expect(board.tasks()).toEqual([]);
  });

  it('says who else is here and what they are touching', () => {
    realtime.receive('PresenceChanged', {
      projectId: 7,
      people: [
        { userId: 1, taskId: 1, kind: 'open' },
        { userId: 2, taskId: 2, kind: 'drag' },
      ],
    });

    expect(board.others().map((p) => p.name)).toEqual(['Ana']); // eu não apareço pra mim
    expect(board.busy().get(1)).toBeUndefined();
    expect(board.busy().get(2)).toMatchObject({ name: 'Ana', dragging: true });
  });
});
