import { HttpClient } from '@angular/common/http';
import { Service, effect, inject, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import { API_URL } from '../config/api.config';
import { Task } from '../models/task';
import { TaskEvent } from '../models/task-event';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';
import { t } from '../i18n/translate';

// só o que os gráficos usam: a descrição, que pode ser enorme, nem vem
export type StatsTask = Pick<Task, 'id' | 'projectId' | 'title' | 'priority' | 'status' | 'createdAt'>;

type StatsJson = { tasks: (Omit<StatsTask, 'createdAt'> & { createdAt: string })[]; events: TaskEvent[] };

// Dados da página Estatísticas: as tasks do projeto principal e o histórico de
// colunas delas
@Service()
export class StatisticsService {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private auth = inject(AuthService);

  readonly tasks = signal<StatsTask[]>([]);
  readonly events = signal<TaskEvent[]>([]);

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
        this.tasks.set([]);
        this.events.set([]);
        this.loading.set(false);
        this.loaded.set(false);
      });
    });
  }

  // GET /api/tasks/stats. Uma busca nova cancela a anterior
  load(projectId: number) {
    this.request?.unsubscribe();
    this.loading.set(true);

    this.request = this.http
      .get<StatsJson>(`${API_URL}/tasks/stats`, { params: { projectId } })
      .subscribe({
        next: ({ tasks, events }) => {
          this.tasks.set(tasks.map((task) => ({ ...task, createdAt: new Date(task.createdAt) })));
          this.events.set(events);
          this.finish();
        },
        error: () => {
          this.finish();
          this.toast.error(t('Não foi possível carregar as estatísticas'));
        },
      });
  }

  private finish() {
    this.loading.set(false);
    this.loaded.set(true);
  }
}
