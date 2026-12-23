import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { API_URL } from '../config/api.config';
import { ACTIVITY_TYPES, Activity, ActivityType } from '../models/activity';
import { localColumnName } from '../models/project';
import { AuthService } from './auth.service';
import { RealtimeService } from './realtime.service';

const ENABLED_KEY = 'kanbular-notifications';
const MUTED_KEY = 'kanbular-notifications-muted';

// A API guarda e manda as 50 mais novas; ao vivo, o limite vale aqui também
const LIMIT = 50;

// O sino: o que as outras pessoas fizeram nos projetos em comum. A API nunca
// manda o que eu mesmo fiz. O que está lido também fica nela, por pessoa.
@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private realtime = inject(RealtimeService);
  private apiUrl = `${API_URL}/activities`;

  readonly enabled = signal(this.read(ENABLED_KEY) === 'true');

  private readonly activities = signal<Activity[]>([]);

  // tipos de atividade desligados em Configurações > Notificações
  readonly mutedTypes = signal<ReadonlySet<ActivityType>>(new Set(this.readMuted()));

  // do mais novo pro mais antigo
  readonly items = computed(() =>
    this.activities()
      .filter((a) => !this.mutedTypes().has(a.type))
      .map((a) => (a.type === 'moved' ? { ...a, from: localColumnName(a.from), to: localColumnName(a.to) } : a))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );

  readonly unreadCount = computed(() =>
    this.enabled() ? this.items().filter((a) => !a.read).length : 0,
  );

  constructor() {
    // entrou (ou ligou o sino): busca. Saiu: esquece as da conta anterior
    effect(() => {
      const loggedIn = this.auth.loggedIn();
      const enabled = this.enabled();
      untracked(() => {
        if (!loggedIn) this.activities.set([]);
        else if (enabled) this.load();
      });
    });

    // Chegou uma ao vivo. Edições seguidas da mesma pessoa na mesma task são uma
    // atividade só, que volta com a hora nova: por isso troca a que já existe.
    this.realtime
      .on('ActivityAdded')
      .subscribe((activity) =>
        this.activities.update((list) => [activity, ...list.filter((a) => a.id !== activity.id)].slice(0, LIMIT)),
      );

    this.realtime.reconnected.subscribe(() => {
      if (this.enabled()) this.load();
    });
  }

  // GET /api/activities
  private load() {
    this.http.get<Activity[]>(this.apiUrl).subscribe({
      next: (activities) => this.activities.set(activities),
      error: () => {}, // sem a lista, o sino só fica vazio
    });
  }

  setEnabled(enabled: boolean) {
    this.enabled.set(enabled);
    this.write(ENABLED_KEY, String(enabled));
  }

  setMutedTypes(types: Iterable<ActivityType>) {
    const muted = new Set(types);
    this.mutedTypes.set(muted);
    this.write(MUTED_KEY, JSON.stringify([...muted]));
  }

  markRead(activity: Activity) {
    this.markAllRead([activity]);
  }

  // sem lista, marca tudo; com o filtro de projeto, só as que estão na tela
  markAllRead(items = this.items()) {
    const ids = items.filter((a) => !a.read).map((a) => a.id);
    if (!ids.length) return;

    const read = new Set(ids);
    this.activities.update((list) => list.map((a) => (read.has(a.id) ? { ...a, read: true } : a)));

    // POST /api/activities/read. Se falhar, elas voltam como novas na próxima vez
    this.http.post(`${this.apiUrl}/read`, { ids }).subscribe({ error: () => {} });
  }

  private readMuted(): ActivityType[] {
    try {
      const types: unknown = JSON.parse(this.read(MUTED_KEY) ?? '[]');
      return Array.isArray(types) ? ACTIVITY_TYPES.filter((t) => types.includes(t)) : [];
    } catch {
      return [];
    }
  }

  private read(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // storage bloqueado: só não fica salvo
    }
  }
}
