import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT, Service, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_URL } from '../config/api.config';
import {
  BoardEvent,
  BoardSnapshot,
  BoardState,
  Change,
  MoveTarget,
  TaskFields,
  applyChange,
  fromSnapshot,
  groupTasks,
  receive,
} from '../models/board-state';
import { BoardJoined, PresentPerson } from '../models/presence';
import { BoardColumn, ColumnColor, ColumnSort } from '../models/project';
import { Task } from '../models/task';
import { AuthService } from './auth.service';
import { ProjectService } from './project.service';
import { RealtimeService } from './realtime.service';
import { ToastService } from './toast.service';

// tempo mínimo do loader na tela: com a API local a resposta chega em poucos ms
// e o loader só "piscaria". Assim dá pra ver o K virar kanban antes de sumir.
const MIN_LOADING_MS = 1400;

// quanto um aviso adiantado espera pelo que falta antes de buscar o quadro todo
const GAP_MS = 500;

// quanto dura o destaque da task que outra pessoa mexeu (task.scss)
const FLASH_MS = 1200;

// uma mudança minha que a tela já mostra. "version" chega com a resposta: ela
// sai da lista quando o quadro confirmado alcança essa versão.
interface Pending {
  id: number;
  projectId: number;
  change: Change | null; // null = só aparece com a resposta (ex.: criar task)
  version: number | null;
}

// Na API, campo que não veio (ou null) = "não mexi". Pra tirar o responsável vai zero.
function toRequest(fields: Partial<TaskFields>) {
  const request: Record<string, unknown> = { ...fields };
  if (fields.assigneeId === null) request['assigneeId'] = 0;
  return request;
}

// o que se sabe de um quadro, além do que está na tela
interface Sync {
  waiting: BoardEvent[]; // avisos adiantados (ver "receive")
  latest: number; // a maior versão de que já se ouviu falar
  timer?: ReturnType<typeof setTimeout>;
  loading?: Promise<void>;
}

// quem mais está mexendo numa task agora
export interface TaskBusy {
  name: string;
  color: string;
  dragging: boolean;
}

// O quadro na memória, sempre em dia com o servidor. É daqui que o Kanban e o
// TaskService leem as tasks e as colunas, e por aqui passa toda mudança.
// Como o estado funciona está em models/board-state.ts.
@Service()
export class BoardService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private projects = inject(ProjectService);
  private realtime = inject(RealtimeService);
  private toast = inject(ToastService);
  private document = inject(DOCUMENT);

  // o que o servidor confirmou, por projeto. Voltar pra um quadro já visto
  // mostra ele na hora, e só busca de novo se algo mudou.
  private readonly boards = signal<ReadonlyMap<number, BoardState>>(new Map());
  private readonly pending = signal<Pending[]>([]);
  private readonly syncs = new Map<number, Sync>();
  private nextId = 0;

  // true enquanto o quadro aberto carrega pela primeira vez (mostra o BoardLoader).
  // Começa true porque antes ainda vem a lista de projetos.
  readonly isLoading = signal(true);
  private loaderId = 0;

  private readonly live = computed<BoardState | null>(() => {
    const projectId = this.projects.activeProjectId();
    const confirmed = projectId === null ? undefined : this.boards().get(projectId);
    if (!confirmed) return null;

    return this.pending()
      .filter((pending) => pending.projectId === projectId)
      .reduce((state, { change }) => (change ? applyChange(state, change) : state), confirmed);
  });

  // enquanto EU arrasto, o que os outros fazem espera: mudar a lista no meio do
  // arraste faria a task pular debaixo do mouse
  private readonly frozen = signal(false);

  // o quadro da tela (null = ainda não carregou)
  readonly view = linkedSignal<{ live: BoardState | null; frozen: boolean }, BoardState | null>({
    source: () => ({ live: this.live(), frozen: this.frozen() }),
    computation: ({ live, frozen }, previous) => {
      const shown = previous?.value;
      return frozen && shown && shown.projectId === live?.projectId ? shown : live;
    },
  });

  readonly tasks = computed<Task[]>(() => this.view()?.tasks ?? []);
  readonly tasksByColumn = computed(() => {
    const view = this.view();
    return view ? groupTasks(view) : new Map<string, Task[]>();
  });

  // ---------- quem está aqui ----------

  private readonly people = signal<PresentPerson[]>([]);

  // os outros com o quadro aberto agora
  readonly others = computed(() => {
    const me = this.auth.user()?.id;
    const members = new Map(this.projects.active()?.people.map((p) => [p.userId, p]));
    return this.people()
      .filter((person) => person.userId !== me && members.has(person.userId))
      .map((person) => {
        const { name, avatar } = members.get(person.userId)!;
        return { ...person, name, avatar };
      });
  });

  // task -> quem está mexendo nela. Duas pessoas na mesma: vale quem arrasta
  readonly busy = computed(() => {
    const busy = new Map<number, TaskBusy>();
    for (const { taskId, kind, name, avatar } of this.others()) {
      if (taskId === null || (busy.has(taskId) && kind !== 'drag')) continue;
      busy.set(taskId, { name, color: avatar.color, dragging: kind === 'drag' });
    }
    return busy;
  });

  // tasks que outra pessoa acabou de mexer: piscam pra ninguém perder a mudança
  readonly flashing = signal<ReadonlySet<number>>(new Set());

  // o quadro está na tela? Só aí vale ficar ouvindo (o Kanban liga e desliga)
  private readonly watching = signal(false);
  private joined: number | null = null;
  private joinId = 0;
  private activity: { taskId: number | null; kind: PresentPerson['kind'] } = { taskId: null, kind: null };

  constructor() {
    // saiu da conta: esquece tudo, pra quem entrar depois neste navegador não ver
    effect(() => {
      if (!this.auth.loggedIn()) untracked(() => this.reset());
    });

    // trocou de projeto: mostra o que já tem ou busca pela primeira vez
    effect(() => {
      const projectId = this.projects.activeProjectId();
      const projectsLoaded = this.projects.loaded();
      untracked(() => {
        if (projectId !== null) this.open(projectId);
        else if (projectsLoaded) this.hideLoader(++this.loaderId, 0);
      });
    });

    // entra na "sala" do quadro aberto (e sai da anterior). Também roda de novo
    // quando a conexão cai e volta.
    effect(() => {
      const online = this.realtime.connected();
      const projectId = this.watching() ? this.projects.activeProjectId() : null;
      untracked(() => this.join(online ? projectId : null, online));
    });

    this.realtime.on('BoardChanged').subscribe((event) => this.onRemoteEvent(event));
    this.realtime.on('PresenceChanged').subscribe(({ projectId, people }) => {
      if (projectId === this.joined) this.people.set(people);
    });
    this.realtime.on('ProjectRemoved').subscribe((projectId) => this.forget(projectId));

    // sem conexão ao vivo (rede que bloqueia, por exemplo), pelo menos voltar
    // pra aba traz o quadro em dia
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState !== 'visible' || !this.watching()) return;
      const projectId = this.projects.activeProjectId();
      if (projectId !== null && !this.realtime.connected()) this.load(projectId);
    });
  }

  // ---------- abrir e sincronizar ----------

  // o Kanban chama ao entrar e ao sair da tela
  watch(on: boolean) {
    this.watching.set(on);
    const projectId = this.projects.activeProjectId();
    // sem o "ao vivo" ninguém diz se o quadro guardado envelheceu: confere já
    if (on && projectId !== null && !this.realtime.connected() && this.boards().has(projectId)) {
      this.load(projectId);
    }
  }

  private async open(projectId: number) {
    const loader = ++this.loaderId;
    if (this.boards().has(projectId)) {
      this.hideLoader(loader, 0);
      return;
    }

    this.isLoading.set(true);
    const startedAt = Date.now();
    await this.load(projectId);
    if (loader === this.loaderId && !this.boards().has(projectId)) {
      this.toast.error('Não foi possível carregar as tarefas');
    }
    this.hideLoader(loader, Math.max(0, MIN_LOADING_MS - (Date.now() - startedAt)));
  }

  // só a abertura mais recente pode esconder o loader
  private hideLoader(loader: number, delay: number) {
    const hide = () => {
      if (loader === this.loaderId) this.isLoading.set(false);
    };
    if (delay) setTimeout(hide, delay);
    else hide();
  }

  // GET /api/projects/{id}/board. Pedidos repetidos enquanto um está a caminho
  // esperam o mesmo; se ele chegar velho, o "settle" pede outro.
  private load(projectId: number): Promise<void> {
    const sync = this.syncOf(projectId);
    sync.loading ??= this.fetch(projectId, sync).finally(() => (sync.loading = undefined));
    return sync.loading;
  }

  private async fetch(projectId: number, sync: Sync) {
    let snapshot: BoardSnapshot;
    try {
      snapshot = await firstValueFrom(this.http.get<BoardSnapshot>(`${API_URL}/projects/${projectId}/board`));
    } catch (error) {
      // sem acesso: a lista de projetos é que diz o que sobrou
      if (error instanceof HttpErrorResponse && error.status === 404) this.projects.load();
      return;
    }

    // saiu da conta ou perdeu o projeto enquanto esperava
    if (this.syncs.get(projectId) !== sync) return;

    const current = this.boards().get(projectId) ?? null;
    if (!current || snapshot.version >= current.version) {
      this.settle(projectId, fromSnapshot(snapshot, current));
    }
  }

  // Guarda o quadro confirmado, encaixa os avisos que esperavam, solta as
  // minhas mudanças já confirmadas e, se ainda falta algum aviso, busca tudo.
  private settle(projectId: number, state: BoardState, wait = GAP_MS) {
    const sync = this.syncOf(projectId);
    const result = receive(state, sync.waiting);
    state = result.state;
    sync.waiting = result.waiting;
    sync.latest = Math.max(sync.latest, state.version);

    const before = this.boards().get(projectId);
    if (before !== state) this.boards.update((boards) => new Map(boards).set(projectId, state));
    if (before?.columns !== state.columns) this.projects.setColumns(projectId, state.columns);

    const done = (p: Pending) =>
      p.projectId === projectId && p.version !== null && p.version <= state.version;
    if (this.pending().some(done)) this.pending.update((list) => list.filter((p) => !done(p)));

    clearTimeout(sync.timer);
    if (state.version < sync.latest) sync.timer = setTimeout(() => this.load(projectId), wait);
  }

  // aplica uma mudança vinda do servidor (resposta ou aviso ao vivo)
  private take(event: BoardEvent) {
    const sync = this.syncOf(event.projectId);
    sync.waiting.push(event);
    sync.latest = Math.max(sync.latest, event.version);

    // ainda carregando pela primeira vez: a mudança se encaixa quando chegar
    const state = this.boards().get(event.projectId);
    if (state) this.settle(event.projectId, state);
  }

  private onRemoteEvent(event: BoardEvent) {
    const before = this.boards().get(event.projectId);
    const pending = this.pending();
    this.take(event);
    if (!before || event.version <= before.version) return; // já tinha aplicado

    // o aviso da minha própria mudança às vezes chega antes da resposta dela
    const isMine = (id: number) =>
      before.tasks.some((task) => task.id === id)
        ? pending.some(({ change }) => change && 'taskId' in change && change.taskId === id)
        : pending.some(({ change }) => change === null);

    // numa mudança de lugar, a task movida é a última; as outras só abriram espaço
    const ids = [...event.tasks.map((task) => task.id), ...event.moves.slice(-1).map((move) => move.id)];
    this.flash(ids.filter((id) => !isMine(id)));
  }

  private flash(ids: number[]) {
    if (!ids.length) return;
    this.flashing.update((set) => new Set([...set, ...ids]));
    setTimeout(
      () => this.flashing.update((set) => new Set([...set].filter((id) => !ids.includes(id)))),
      FLASH_MS,
    );
  }

  private syncOf(projectId: number): Sync {
    let sync = this.syncs.get(projectId);
    if (!sync) this.syncs.set(projectId, (sync = { waiting: [], latest: 0 }));
    return sync;
  }

  private forget(projectId: number) {
    clearTimeout(this.syncs.get(projectId)?.timer);
    this.syncs.delete(projectId);
    this.pending.update((list) => list.filter((p) => p.projectId !== projectId));
    this.boards.update((boards) => {
      const rest = new Map(boards);
      rest.delete(projectId);
      return rest;
    });
  }

  private reset() {
    this.syncs.forEach((sync) => clearTimeout(sync.timer));
    this.syncs.clear();
    this.queues.clear();
    this.boards.set(new Map());
    this.pending.set([]);
    this.people.set([]);
    this.frozen.set(false);
    this.loaderId++;
    this.isLoading.set(true);
  }

  // ---------- presença ----------

  private async join(projectId: number | null, online: boolean) {
    const id = ++this.joinId;
    if (projectId !== this.joined) this.people.set([]);

    const previous = this.joined;
    this.joined = projectId;
    if (projectId === null) {
      if (previous !== null && online) this.realtime.invoke('LeaveBoard').catch(() => {});
      return;
    }

    try {
      const { version, people } = await this.realtime.invoke<BoardJoined>('JoinBoard', projectId);
      if (id !== this.joinId) return;
      this.people.set(people);
      this.sendActivity();

      // o que mudou antes de eu entrar não vai ser avisado: busca agora
      const sync = this.syncOf(projectId);
      sync.latest = Math.max(sync.latest, version);
      const state = this.boards().get(projectId);
      if (state) this.settle(projectId, state, 0);
      else this.load(projectId);
    } catch {
      // caiu no meio (ao voltar, entra de novo) ou perdi o acesso
      if (id === this.joinId && this.realtime.connected()) this.projects.load();
    }
  }

  // "estou arrastando a 12", "abri a 12" ou "soltei" (null)
  setActivity(taskId: number | null, kind: PresentPerson['kind']) {
    if (this.activity.taskId === taskId && this.activity.kind === kind) return;
    this.activity = { taskId, kind };
    this.sendActivity();
  }

  private sendActivity() {
    if (this.joined === null || !this.realtime.connected()) return;
    this.realtime.invoke('SetActivity', this.activity.taskId, this.activity.kind).catch(() => {});
  }

  // começo e fim do meu arraste (ver "frozen")
  freeze(on: boolean) {
    this.view(); // garante que o que fica parado é o quadro de agora
    this.frozen.set(on);
  }

  // ---------- minhas mudanças ----------
  // Todas devolvem uma Promise que falha se a API recusar; quem chama mostra o
  // erro. A tela já desfez a mudança sozinha.

  createTask(projectId: number, fields: Omit<TaskFields, 'labels' | 'checklist'>): Promise<BoardEvent> {
    return this.send(projectId, () => this.http.post<BoardEvent>(`${API_URL}/tasks`, { projectId, ...fields }));
  }

  // só os campos que mudaram: se outra pessoa mudou os outros, eles ficam
  editTask(task: Task, fields: Partial<TaskFields>) {
    return this.send(
      task.projectId,
      () => this.http.put<BoardEvent>(`${API_URL}/tasks/${task.id}`, toRequest(fields)),
      { kind: 'edit', taskId: task.id, fields },
    );
  }

  moveTask(task: Task, target: MoveTarget) {
    return this.send(
      task.projectId,
      () => this.http.put<BoardEvent>(`${API_URL}/tasks/${task.id}/move`, target),
      { kind: 'move', taskId: task.id, target },
    );
  }

  // Só sai da tela com a resposta: uma tarefa que some e volta (se a API
  // recusar) assustaria mais do que esperar um instante.
  removeTask(task: Pick<Task, 'id' | 'projectId'>) {
    return this.send(task.projectId, () => this.http.delete<BoardEvent>(`${API_URL}/tasks/${task.id}`));
  }

  // columnIds: todas as colunas, na ordem nova
  reorderColumns(projectId: number, columnIds: number[]) {
    return this.send(
      projectId,
      () => this.http.put<BoardEvent>(`${API_URL}/projects/${projectId}/columns/order`, { columnIds }),
      { kind: 'reorder', columnIds },
    );
  }

  addColumn(projectId: number, name: string, color: ColumnColor) {
    return this.send(projectId, () =>
      this.http.post<BoardEvent>(`${API_URL}/projects/${projectId}/columns`, { name, color }),
    );
  }

  renameColumn(column: BoardColumn, name: string) {
    return this.send(
      column.projectId,
      () => this.http.put<BoardEvent>(this.columnUrl(column), { name, color: column.color }),
      { kind: 'rename', columnId: column.id, name },
    );
  }

  sortColumn(column: BoardColumn, sort: ColumnSort) {
    return this.send(
      column.projectId,
      () => this.http.put<BoardEvent>(`${this.columnUrl(column)}/sort`, { sort }),
      { kind: 'sort', columnId: column.id, sort },
    );
  }

  // moveTo = coluna que recebe as tasks; null = as tasks são apagadas junto
  removeColumn(column: BoardColumn, moveTo: string | null) {
    const params: Record<string, string> = moveTo === null ? {} : { moveTo };
    return this.send(column.projectId, () =>
      this.http.delete<BoardEvent>(this.columnUrl(column), { params }),
    );
  }

  private columnUrl(column: BoardColumn) {
    return `${API_URL}/projects/${column.projectId}/columns/${column.id}`;
  }

  // As minhas mudanças de um projeto vão uma de cada vez, na ordem em que fiz:
  // mandadas juntas, a segunda poderia chegar primeiro. A tela não espera.
  private readonly queues = new Map<number, Promise<unknown>>();

  private send(projectId: number, request: () => Observable<BoardEvent>, change: Change | null = null): Promise<BoardEvent> {
    const id = ++this.nextId;
    this.pending.update((list) => [...list, { id, projectId, change, version: null }]);

    const result = (this.queues.get(projectId) ?? Promise.resolve())
      .then(() => firstValueFrom(request()))
      .then(
        (event) => {
          this.pending.update((list) => list.map((p) => (p.id === id ? { ...p, version: event.version } : p)));
          this.take(event);
          return event;
        },
        (error: unknown) => {
          this.pending.update((list) => list.filter((p) => p.id !== id));
          // recusada (ou a resposta se perdeu): confere como o quadro ficou
          if (this.syncs.has(projectId)) this.load(projectId);
          throw error;
        },
      );

    this.queues.set(projectId, result.catch(() => {}));
    return result;
  }
}
