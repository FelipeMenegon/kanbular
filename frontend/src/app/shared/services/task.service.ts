import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../config/api.config';
import { catchError, concatMap, from, map, of, toArray } from 'rxjs';
import { Task } from '../models/task';
import { TaskFields, TaskJson, parseTask } from '../models/board-state';
import { ToastService } from './toast.service';
import { AttachmentService } from './attachment.service';
import { ProjectService } from './project.service';
import { AuthService } from './auth.service';
import { BoardService } from './board.service';
import { matchesTask } from '../utils/search';

// O que as telas fazem com as tasks: criar, salvar, buscar e abrir os modais.
// As tasks em si (e o "ao vivo") ficam no BoardService.
@Injectable({
  providedIn: 'root',
})
export class TaskService {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private attachments = inject(AttachmentService);
  private projects = inject(ProjectService);
  private auth = inject(AuthService);
  private board = inject(BoardService);
  private apiUrl = `${API_URL}/tasks`;

  // as tasks do projeto aberto, como estão na tela
  readonly tasks = this.board.tasks;

  // true enquanto o quadro carrega pela primeira vez (mostra o BoardLoader)
  readonly isLoading = this.board.isLoading;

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

  // GET /api/tasks (sem projectId = todos os projetos)
  loadAllTasks() {
    this.http.get<TaskJson[]>(this.apiUrl).subscribe({
      next: (tasks) => this.allTasks.set(tasks.map(parseTask)),
      error: () => this.toast.error('Não foi possível buscar as tarefas dos projetos'),
    });
  }

  // abre o projeto da task no quadro; o modal aparece assim que as tasks chegarem
  openTaskInProject(task: Task) {
    if (task.projectId !== this.projects.activeProjectId()) this.projects.setActive(task.projectId);
    this.openEditModal(task);
  }

  openedModal = signal(false);

  // Só guarda QUAL task está aberta; o conteúdo vem do quadro. Assim o modal
  // mostra na hora o que outra pessoa mudar nela.
  private readonly editing = signal<Pick<Task, 'id' | 'projectId'> | null>(null);

  // task aberta no modal de detalhes (null = fechado)
  readonly editingTask = computed<Task | null>(() => {
    const editing = this.editing();
    if (!editing || editing.projectId !== this.projects.activeProjectId()) return null;
    return this.tasks().find((task) => task.id === editing.id) ?? null;
  });

  // a coluna que recebe as tasks novas: a primeira em que eu posso mexer (a API
  // escolhe do mesmo jeito). null = só posso olhar este projeto
  readonly newTaskColumn = computed(() => {
    const project = this.projects.active();
    return project?.columns.find((column) => !project.blockedColumnIds.includes(column.id)) ?? null;
  });

  constructor() {
    // saiu da conta: esquece as tasks, pra quem entrar depois neste navegador não vê-las
    effect(() => {
      if (this.auth.loggedIn()) return;
      untracked(() => {
        this.allTasks.set([]);
        this.closeModals();
      });
    });

    // trocou de projeto: não deixa um modal aberto do anterior na tela
    effect(() => {
      const projectId = this.projects.activeProjectId();
      untracked(() => {
        this.openedModal.set(false);
        if (this.editing()?.projectId !== projectId) this.editing.set(null);
      });
    });

    // a task aberta sumiu do quadro (apagaram a coluna dela com as tarefas)
    let shown: number | null = null;
    effect(() => {
      const editing = this.editing();
      const task = this.editingTask();
      if (task) {
        shown = task.id;
      } else if (editing && editing.id === shown) {
        shown = null;
        untracked(() => {
          this.editing.set(null);
          this.toast.error('Essa tarefa foi apagada por outra pessoa');
        });
      }
    });
  }

  openModal() {
    if (this.projects.active()?.tasksLocked) {
      this.toast.error('O criador deste template não permite criar tarefas novas');
      return;
    }
    if (!this.newTaskColumn() && this.projects.active()) {
      this.toast.error('Você só pode visualizar este projeto');
      return;
    }
    this.editing.set(null);
    this.openedModal.set(true);
  }

  openEditModal(task: Task) {
    this.openedModal.set(false);
    this.editing.set({ id: task.id, projectId: task.projectId });
  }

  closeModals() {
    this.openedModal.set(false);
    this.editing.set(null);
  }

  // cria a task e depois sobe os anexos (um por vez) pra ela
  async createTask(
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

    try {
      const { tasks } = await this.board.createTask(projectId, { title, description, priority });
      if (files.length) this.uploadAttachments(tasks[0].id, files);
    } catch (error) {
      this.toast.error(this.projects.apiMessage(error, 'Não foi possível criar a tarefa'));
    }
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

  // Salva o que mudou no modal de detalhes e avisa com um toast só. "changes"
  // tem só os campos que a pessoa mudou: os outros nem são enviados, pra não
  // desfazer o que alguém mudou neles nesse meio tempo.
  async saveTask(task: Task, changes: Partial<TaskFields & Pick<Task, 'status'>>) {
    const { status, ...fields } = changes;
    const requests: Promise<unknown>[] = [];

    if (Object.keys(fields).length) requests.push(this.board.editTask(task, fields));
    // mudou de coluna pelo modal: vai pro fim dela, sem mexer na ordenação
    if (status !== undefined) requests.push(this.board.moveTask(task, { status, append: true }));
    if (!requests.length) return;

    try {
      await Promise.all(requests);
      this.toast.success('Tarefa salva com sucesso');
    } catch (error) {
      this.toast.error(this.projects.apiMessage(error, 'Não foi possível salvar a tarefa'));
    }
  }
}
