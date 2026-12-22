import { Injectable, computed, signal } from '@angular/core';
import { ACTIVITY_TYPES, Activity, ActivityType, ActivityUser } from '../models/activity';

const ENABLED_KEY = 'kanbular-notifications';
const READ_KEY = 'kanbular-notifications-read';
const MUTED_KEY = 'kanbular-notifications-muted';

// Rascunho sem login: "você" é fixo e a outra pessoa do quadro é de exemplo.
// Quando tiver autenticação, o usuário atual vem da sessão e as atividades
// do backend (ex.: SignalR), e o resto do componente continua igual.
const ME: ActivityUser = { id: 'me', name: 'Você' };
const MARINA: ActivityUser = { id: 'marina', name: 'Marina Costa' };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function ago(ms: number) {
  return new Date(Date.now() - ms).toISOString();
}

function mockActivities(): Activity[] {
  const kanbular = { id: 1, name: 'Kanbular', color: 'purple' as const };
  const site = { id: 2, name: 'Site institucional', color: 'teal' as const };

  return [
    {
      id: 1,
      type: 'moved',
      actor: MARINA,
      project: kanbular,
      task: { id: 101, title: 'Tela de login' },
      from: 'todo',
      to: 'in-progress',
      createdAt: ago(3 * MINUTE),
    },
    {
      id: 2,
      type: 'commented',
      actor: MARINA,
      project: kanbular,
      task: { id: 102, title: 'Arrastar tarefas entre colunas' },
      excerpt: 'No celular o arrasto tá travando quando a coluna tem scroll.',
      createdAt: ago(25 * MINUTE),
    },
    // ação sua: não vira notificação (só avisa o que outra pessoa fez)
    {
      id: 3,
      type: 'edited',
      actor: ME,
      project: kanbular,
      task: { id: 103, title: 'Tema escuro' },
      createdAt: ago(40 * MINUTE),
    },
    {
      id: 4,
      type: 'priority',
      actor: MARINA,
      project: site,
      task: { id: 201, title: 'Revisar textos da home' },
      priority: 'high',
      createdAt: ago(2 * HOUR),
    },
    {
      id: 5,
      type: 'created',
      actor: MARINA,
      project: site,
      task: { id: 202, title: 'Otimizar imagens do banner' },
      createdAt: ago(5 * HOUR),
    },
    {
      id: 6,
      type: 'attached',
      actor: MARINA,
      project: kanbular,
      task: { id: 104, title: 'Ícones do menu' },
      createdAt: ago(26 * HOUR),
    },
    {
      id: 7,
      type: 'moved',
      actor: MARINA,
      project: kanbular,
      task: { id: 105, title: 'Busca com Ctrl + K' },
      from: 'in-progress',
      to: 'done',
      createdAt: ago(28 * HOUR),
    },
    {
      id: 8,
      type: 'deleted',
      actor: MARINA,
      project: site,
      task: { id: 203, title: 'Página de contato antiga' },
      createdAt: ago(3 * 24 * HOUR),
    },
  ];
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  readonly currentUser = ME;

  readonly enabled = signal(this.read(ENABLED_KEY) === 'true');

  private readonly activities = signal<Activity[]>(mockActivities());

  // ids já lidos (no backend isso vira um campo por usuário)
  private readonly readIds = signal(new Set<number>(this.readList()));

  // tipos de atividade desligados em Configurações > Notificações
  readonly mutedTypes = signal<ReadonlySet<ActivityType>>(new Set(this.readMuted()));

  // só o que outra pessoa fez, do mais novo pro mais antigo
  readonly items = computed(() =>
    this.activities()
      .filter((a) => a.actor.id !== this.currentUser.id && !this.mutedTypes().has(a.type))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );

  readonly unreadCount = computed(() =>
    this.enabled() ? this.items().filter((a) => this.isUnread(a)).length : 0,
  );

  isUnread(activity: Activity) {
    return !this.readIds().has(activity.id);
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
    if (!this.isUnread(activity)) return;
    this.saveRead(new Set(this.readIds()).add(activity.id));
  }

  // sem lista, marca tudo; com o filtro de projeto, só as que estão na tela
  markAllRead(items = this.items()) {
    this.saveRead(new Set([...this.readIds(), ...items.map((a) => a.id)]));
  }

  private saveRead(ids: Set<number>) {
    this.readIds.set(ids);
    this.write(READ_KEY, JSON.stringify([...ids]));
  }

  private readList(): number[] {
    try {
      const ids: unknown = JSON.parse(this.read(READ_KEY) ?? '[]');
      return Array.isArray(ids) ? ids.filter((id) => typeof id === 'number') : [];
    } catch {
      return [];
    }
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
