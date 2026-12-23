import { HttpClient } from '@angular/common/http';
import { Service, effect, inject, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import { API_URL } from '../config/api.config';
import { Task } from '../models/task';
import { TaskEvent } from '../models/task-event';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';

// só o que os gráficos usam: a descrição, que pode ser enorme, nem vem
export type StatsTask = Pick<Task, 'id' | 'projectId' | 'title' | 'priority' | 'status' | 'createdAt'>;

export interface StatsData {
  projectId: number | null; // null = todos os projetos
  tasks: StatsTask[];
  events: TaskEvent[]; // o histórico de colunas dessas tasks
}

type StatsJson = { tasks: (Omit<StatsTask, 'createdAt'> & { createdAt: string })[]; events: TaskEvent[] };

// Dados da página Estatísticas, de um projeto ou de todos
@Service()
export class StatisticsService {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private auth = inject(AuthService);

  // o que está na tela; ao trocar de projeto, fica até o novo chegar
  readonly data = signal<StatsData | null>(null);
  readonly loading = signal(false);
  // true depois da primeira resposta (mesmo com erro)
  readonly loaded = signal(false);

  private request?: Subscription;

  constructor() {
    // saiu da conta: quem entrar depois neste navegador não vê os números dela
    effect(() => {
      if (this.auth.loggedIn()) return;
      untracked(() => {
        this.request?.unsubscribe();
        this.data.set(null);
        this.loading.set(false);
        this.loaded.set(false);
      });
    });
  }

  // GET /api/tasks/stats. Uma busca nova cancela a anterior
  load(projectId: number | null) {
    this.request?.unsubscribe();
    this.loading.set(true);

    this.request = this.http
      .get<StatsJson>(`${API_URL}/tasks/stats`, { params: projectId === null ? {} : { projectId } })
      .subscribe({
        next: ({ tasks, events }) => {
          this.data.set({
            projectId,
            tasks: tasks.map((task) => ({ ...task, createdAt: new Date(task.createdAt) })),
            events,
          });
          this.finish();
        },
        error: () => {
          this.finish();
          this.toast.error('Não foi possível carregar as estatísticas');
        },
      });
  }

  private finish() {
    this.loading.set(false);
    this.loaded.set(true);
  }
}
