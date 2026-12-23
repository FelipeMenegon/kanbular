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

  // GET /api/tasks/search: em todos os projetos (página "Meus Projetos"). Quem
  // procura é o servidor, que manda só os primeiros resultados e o total.
  searchEverywhere(query: string) {
    return this.http
      .get<{ total: number; tasks: TaskJson[] }>(`${this.apiUrl}/search`, { params: { q: query } })
      .pipe(map(({ total, tasks }) => ({ total, tasks: tasks.map(parseTask) })));
  }

  // abre o projeto da task no quadro; o modal aparece assim que as tasks chegarem
  openTaskInProject(task: Pick<Task, 'id' | 'projectId'>) {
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
        this.clearSearch();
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

    // a task aberta sumiu do quadro (alguém apagou ela, ou a coluna com as tarefas)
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
          if (editing.id !== this.deletingId) this.toast.error('Essa tarefa foi apagada por outra pessoa');
        });
      }
    });
  }

  openModal() {
    const project = this.projects.active();
    if (project?.tasksLocked) {
      this.toast.error(
        project.role === 'owner'
          ? 'Destrave o projeto para criar tarefas'
          : 'Este projeto está travado: só o dono pode destravar',
      );
      return;
    }
    if (!this.newTaskColumn() && this.projects.active()) {
      this.toast.error('Você só pode visualizar este projeto');
      return;
    }
    this.editing.set(null);
    this.openedModal.set(true);
  }

  openEditModal(task: Pick<Task, 'id' | 'projectId'>) {
    this.openedModal.set(false);
    this.editing.set({ id: task.id, projectId: task.projectId });
  }

  closeModals() {
    this.openedModal.set(false);
    this.editing.set(null);
  }

  // Cria a task e depois sobe os anexos (um por vez) pra ela. Devolve se deu
  // certo: se não, a janela continua aberta com tudo que a pessoa escreveu.
  async createTask(
    fields: Omit<TaskFields, 'labels' | 'checklist'>,
    files: File[] = [],
  ): Promise<boolean> {
    // a task vai pro projeto aberto no quadro
    const projectId = this.projects.activeProjectId();
    if (projectId === null) {
      this.toast.error('Crie um projeto antes de adicionar tarefas');
      return false;
    }

    try {
      const { tasks } = await this.board.createTask(projectId, fields);
      if (files.length) this.uploadAttachments(tasks[0].id, files);
      return true;
    } catch (error) {
      this.toast.error(this.projects.apiMessage(error, 'Não foi possível criar a tarefa'));
      return false;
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
  // desfazer o que alguém mudou neles nesse meio tempo. Devolve se deu certo.
  async saveTask(task: Task, changes: Partial<TaskFields & Pick<Task, 'status'>>): Promise<boolean> {
    const { status, ...fields } = changes;
    const requests: Promise<unknown>[] = [];

    if (Object.keys(fields).length) requests.push(this.board.editTask(task, fields));
    // mudou de coluna pelo modal: vai pro fim dela, sem mexer na ordenação
    if (status !== undefined) requests.push(this.board.moveTask(task, { status, append: true }));
    if (!requests.length) return true;

    // espera todas: se uma falhar, a janela só volta quando as outras terminarem
    const results = await Promise.allSettled(requests);
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) this.toast.error(this.projects.apiMessage(failed.reason, 'Não foi possível salvar a tarefa'));
    else this.toast.success('Tarefa salva com sucesso');
    return !failed;
  }

  // a task que EU estou excluindo: ela sumir do quadro não é novidade pra mim
  private deletingId: number | null = null;

  // DELETE /api/tasks/{id}. A janela fecha sozinha quando a task sai do quadro
  async deleteTask(task: Task): Promise<boolean> {
    this.deletingId = task.id;
    try {
      await this.board.removeTask(task);
      this.toast.success('Tarefa excluída');
      return true;
    } catch (error) {
      this.deletingId = null;
      this.toast.error(this.projects.apiMessage(error, 'Não foi possível excluir a tarefa'));
      return false;
    }
  }
}
