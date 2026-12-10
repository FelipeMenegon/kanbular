import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../config/api.config';
import { forkJoin } from 'rxjs';
import { Task } from '../models/task';
import { TaskEvent } from '../models/task-event';
import { ToastService } from './toast.service';

// Dados da página Estatísticas: as tasks e o histórico de colunas de todos os
// projetos. O filtro de projeto é feito na tela, então trocar é instantâneo.
@Injectable({
  providedIn: 'root',
})
export class StatisticsService {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private apiUrl = `${API_URL}/tasks`;

  readonly tasks = signal<Task[]>([]);
  readonly events = signal<TaskEvent[]>([]);

  readonly loading = signal(false);
  // true depois da primeira resposta (mesmo com erro)
  readonly loaded = signal(false);

  // GET /api/tasks + GET /api/tasks/events
  load() {
    this.loading.set(true);

    forkJoin({
      tasks: this.http.get<Task[]>(this.apiUrl),
      events: this.http.get<TaskEvent[]>(`${this.apiUrl}/events`),
    }).subscribe({
      next: ({ tasks, events }) => {
        this.tasks.set(tasks.map((task) => ({ ...task, createdAt: new Date(task.createdAt) })));
        this.events.set(events);
        this.loading.set(false);
        this.loaded.set(true);
      },
      error: () => {
        this.loading.set(false);
        this.loaded.set(true);
        this.toast.error('Não foi possível carregar as estatísticas');
      },
    });
  }
}
