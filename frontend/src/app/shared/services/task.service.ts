import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../config/api.config';
import { Observable, catchError, concatMap, finalize, forkJoin, from, map, of, toArray } from 'rxjs';
import { Task } from '../models/task';
import { ToastService } from './toast.service';
import { AttachmentService } from './attachment.service';
import { ProjectService } from './project.service';
import { AuthService } from './auth.service';
import { matchesTask } from '../utils/search';

// tempo mínimo do loader na tela: com a API local a resposta chega em poucos ms
// e o loader só "piscaria". Assim dá pra ver o K virar kanban antes de sumir.
const MIN_LOADING_MS = 1400;

@Injectable({
  providedIn: 'root',
})
export class TaskService {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private attachments = inject(AttachmentService);
  private projects = inject(ProjectService);
  private auth = inject(AuthService);
  private apiUrl = `${API_URL}/tasks`;

  tasks = signal<Task[]>([]);

  // true enquanto o loadTasks() busca as tarefas (mostra o BoardLoader).
  // Começa true porque antes ainda vem a lista de projetos.
  isLoading = signal(true);

  // só a chamada mais recente do loadTasks() pode esconder o loader
  private loadId = 0;

  // termo digitado no search do header; usado só nos resultados do dropdown
  searchQuery = signal('');

  isSearching = computed(() => this.searchQuery().trim().length > 0);

  // tasks que batem com a busca (não filtra o quadro)
  filteredTasks = computed(() => {
    const query = this.searchQuery();
    return this.tasks().filter((task) => matchesTask(task, query));
  });

  clearSearch() {
    this.searchQuery.set('');
  }

  // tasks de todos os projetos: o search usa na página "Meus Projetos"
  allTasks = signal<Task[]>([]);

  // task escolhida no search de outro projeto: abre o modal quando o quadro dela carregar
  private pendingTaskId: number | null = null;

  // GET /api/tasks (sem projectId = todos os projetos)
  loadAllTasks() {
    this.http.get<Task[]>(this.apiUrl).subscribe({
      next: (tasks) =>
        this.allTasks.set(tasks.map((task) => ({ ...task, createdAt: new Date(task.createdAt) }))),
      error: () => this.toast.error('Não foi possível buscar as tarefas dos projetos'),
    });
  }

  // abre o projeto da task no quadro e, quando as tasks dele chegarem, o modal de detalhes
  openTaskInProject(task: Task) {
    if (task.projectId === this.projects.activeProjectId()) {
      const current = this.tasks().find((t) => t.id === task.id);
      if (current) {
        this.openEditModal(current);
        return;
      }
      this.pendingTaskId = task.id;
      this.loadTasks();
      return;
    }

    this.pendingTaskId = task.id;
    this.projects.setActive(task.projectId);
  }

  openedModal = signal(false);

  // task aberta no modal de detalhes (null = fechado)
  editingTask = signal<Task | null>(null);

  // projeto das tasks que estão em this.tasks
  private loadedProjectId: number | null = null;

  constructor() {
    // saiu da conta: esquece as tasks, pra quem entrar depois neste navegador não vê-las
    effect(() => {
      if (this.auth.loggedIn()) return;
      untracked(() => {
        this.tasks.set([]);
        this.allTasks.set([]);
        this.loadedProjectId = null;
      });
    });

    // cada projeto tem as próprias tasks: troca de projeto = recarrega o quadro.
    // Espera a lista de projetos chegar; se não houver nenhum, o quadro fica vazio.
    effect(() => {
      const projectId = this.projects.activeProjectId();
      const projectsLoaded = this.projects.loaded();

      untracked(() => {
        if (projectId !== null) {
          this.loadTasks();
        } else if (projectsLoaded) {
          this.loadId++;
          this.loadedProjectId = null;
          this.tasks.set([]);
          this.isLoading.set(false);
        }
      });
    });
  }

  // GET /api/tasks?projectId=...
  loadTasks() {
    const projectId = this.projects.activeProjectId();
    if (projectId === null) return;

    const id = ++this.loadId;
    const startedAt = Date.now();
    this.isLoading.set(true);

    // outro projeto: não deixa as tasks (nem um modal aberto) do anterior na tela
    if (projectId !== this.loadedProjectId) {
      this.tasks.set([]);
      this.closeModals();
    }

    this.http
      .get<Task[]>(this.apiUrl, { params: { projectId } })
      .pipe(
        finalize(() => {
          const remaining = Math.max(0, MIN_LOADING_MS - (Date.now() - startedAt));
          setTimeout(() => {
            if (id === this.loadId) this.isLoading.set(false);
          }, remaining);
        }),
      )
      .subscribe({
        next: (tasks) => {
          // trocou de projeto enquanto esperava: essa resposta já não vale
          if (id !== this.loadId) return;

          this.loadedProjectId = projectId;
          this.tasks.set(
            tasks.map((task) => ({
              ...task,
              createdAt: new Date(task.createdAt),
            })),
          );

          if (this.pendingTaskId !== null) {
            const pending = this.tasks().find((task) => task.id === this.pendingTaskId);
            this.pendingTaskId = null;
            if (pending) this.openEditModal(pending);
          }
        },
        error: () => {
          this.pendingTaskId = null;
          this.toast.error('Não foi possível carregar as tarefas');
        },
      });
  }

  openModal() {
    this.editingTask.set(null);
    this.openedModal.set(true);
  }

  openEditModal(task: Task) {
    this.openedModal.set(false);
    this.editingTask.set(task);
  }

  closeModals() {
    this.openedModal.set(false);
    this.editingTask.set(null);
  }

  // salva a ordem completa de uma coluna depois de um drag (taskIds já na ordem final,
  // incluindo a task movida). Atualiza a tela na hora; se der erro, recarrega do banco.
  reorderColumn(movedTaskId: number, status: Task['status'], taskIds: number[]) {
    this.tasks.update((tasks) => {
      const oldStatus = tasks.find((t) => t.id === movedTaskId)?.status;

      const updated = tasks.map((task) => {
        const index = taskIds.indexOf(task.id);
        return index === -1 ? { ...task } : { ...task, status, position: index };
      });

      // fecha o buraco na coluna de onde a task saiu
      if (oldStatus && oldStatus !== status) {
        this.updatePositions(
          updated.filter((t) => t.status === oldStatus).sort((a, b) => a.position - b.position),
        );
      }

      return updated;
    });

    // PUT /api/tasks/reorder
    this.http
      .put(`${this.apiUrl}/reorder`, { status, taskIds })
      .subscribe({ error: () => this.loadTasks() });
  }

  // atualiza a lista na tela na hora e devolve a requisição pro servidor
  private moveLocally(taskId: number, newStatus: Task['status'], newPosition: number) {
    this.tasks.update((tasks) => {
      const updatedTasks = tasks.map((task) => ({ ...task }));

      const taskIndex = updatedTasks.findIndex((task) => task.id === taskId);

      if (taskIndex === -1) return tasks;

      const [movedTask] = updatedTasks.splice(taskIndex, 1);

      movedTask.status = newStatus;

      const tasksInColumn = updatedTasks
        .filter((task) => task.status === newStatus)
        .sort((a, b) => a.position - b.position);

      tasksInColumn.splice(newPosition, 0, movedTask);

      this.updatePositions(tasksInColumn);

      const otherTasks = updatedTasks.filter((task) => task.status !== newStatus);

      return [...otherTasks, ...tasksInColumn];
    });

    return this.http.put(`${this.apiUrl}/${taskId}/move`, { status: newStatus, position: newPosition });
  }

  private updatePositions(tasks: Task[]) {
    tasks.forEach((task, index) => {
      task.position = index;
    });
  }

  // POST /api/tasks, depois sobe os anexos (um por vez) pra task criada
  createTask(
    title: string,
    description: string,
    priority: 'low' | 'medium' | 'high',
    files: File[] = [],
  ) {
    // a task vai pro projeto aberto no quadro
    const projectId = this.projects.activeProjectId();
    if (projectId === null) {
      this.toast.error('Crie um projeto antes de adicionar tarefas');
      return;
    }

    this.http.post<Task>(this.apiUrl, { projectId, title, description, priority }).subscribe({
      next: (task) => {
        // se trocou de projeto enquanto salvava, a task não é do quadro da tela
        if (task.projectId === this.projects.activeProjectId()) {
          this.tasks.update((tasks) => [...tasks, { ...task, createdAt: new Date(task.createdAt) }]);
        }
        if (files.length) this.uploadAttachments(task.id, files);
      },
      error: () => this.toast.error('Não foi possível criar a tarefa'),
    });
  }

  private uploadAttachments(taskId: number, files: File[]) {
    from(files)
      .pipe(
        concatMap((file) =>
          this.attachments.upload(taskId, file).pipe(
            map(() => null),
            catchError(() => of(file.name)), // um arquivo com erro não impede os outros
          ),
        ),
        toArray(),
      )
      .subscribe((results) => {
        const failed = results.filter((name): name is string => name !== null);
        if (!failed.length) return;

        this.toast.error(
          failed.length === 1
            ? `Não foi possível anexar "${failed[0]}"`
            : `Não foi possível anexar ${failed.length} arquivos`,
        );
      });
  }

  // depois de excluir uma coluna (ProjectService.removeColumn): as tasks dela
  // vão pro fim da coluna moveTo, ou somem (moveTo null), como a API fez
  applyColumnRemoval(projectId: number, key: string, moveTo: string | null) {
    const apply = (tasks: Task[]) => {
      const inColumn = (t: Task, status: string) => t.projectId === projectId && t.status === status;
      if (moveTo === null) return tasks.filter((t) => !inColumn(t, key));

      // na mesma ordem em que estavam, depois das que já estão no destino
      const start = tasks.filter((t) => inColumn(t, moveTo)).length;
      const newPosition = new Map(
        tasks
          .filter((t) => inColumn(t, key))
          .sort((a, b) => a.position - b.position)
          .map((t, i) => [t.id, start + i]),
      );

      return tasks.map((t) =>
        newPosition.has(t.id) ? { ...t, status: moveTo, position: newPosition.get(t.id)! } : t,
      );
    };

    this.tasks.update(apply);
    this.allTasks.update(apply);
  }

  // salva o que mudou no modal de detalhes (campos e/ou coluna) e avisa com um toast só
  saveTask(
    task: Task,
    changes: Pick<Task, 'title' | 'description' | 'priority' | 'status'>,
  ) {
    const requests: Observable<unknown>[] = [];
    const { title, description, priority, status } = changes;

    if (title !== task.title || description !== task.description || priority !== task.priority) {
      this.tasks.update((tasks) =>
        tasks.map((t) => (t.id === task.id ? { ...t, title, description, priority } : t)),
      );

      // PUT /api/tasks/{id}
      requests.push(this.http.put(`${this.apiUrl}/${task.id}`, { title, description, priority }));
    }

    if (status !== task.status) {
      // mudou de coluna: vai pro fim da nova coluna
      const position = this.tasks().filter((t) => t.status === status).length;
      requests.push(this.moveLocally(task.id, status, position));
    }

    if (!requests.length) return;

    forkJoin(requests).subscribe({
      next: () => this.toast.success('Tarefa salva com sucesso'),
      error: () => {
        this.toast.error('Não foi possível salvar a tarefa');
        this.loadTasks();
      },
    });
  }
}
