import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { FilterOption, FilterSelect } from '../../../shared/components/filter-select/filter-select';
import { CollabPerson, withAvatar } from '../../../shared/models/collaboration';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { ProjectService } from '../../../shared/services/project.service';
import { Activity, ActivityType } from '../../../shared/models/activity';
import { Task } from '../../../shared/models/task';

const DAY = 24 * 60 * 60 * 1000;

interface Group {
  label: string;
  items: Activity[];
}

type Tab = 'projects' | 'collaborators';
type RequestOrder = 'newest' | 'oldest';

@Component({
  selector: 'app-notifications',
  imports: [Avatar, FilterSelect],
  styleUrl: './notifications.scss',
  templateUrl: './notifications.html',
  host: {
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(document:keydown.escape)': 'close()',
  },
})
export class Notifications {
  readonly notifications = inject(NotificationService);
  readonly collab = inject(CollaborationService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly open = signal(false);
  readonly tab = signal<Tab>('projects');

  // pedidos de colaboração: esperam uma resposta, então aparecem (e contam no
  // sino) mesmo com as notificações desligadas
  readonly requestOrder = signal<RequestOrder>('newest');
  readonly orderOptions: FilterOption<RequestOrder>[] = [
    { value: 'newest', label: 'Mais recentes primeiro' },
    { value: 'oldest', label: 'Mais antigas primeiro' },
  ];
  readonly requests = computed(() => {
    const direction = this.requestOrder() === 'newest' ? -1 : 1;
    return this.collab
      .received()
      .map(withAvatar)
      .sort((a, b) => direction * (Date.parse(a.since) - Date.parse(b.since)));
  });
  readonly badgeCount = computed(() => this.notifications.unreadCount() + this.requests().length);

  // nome e cor das colunas de origem e destino ("moved")
  protected readonly projects = inject(ProjectService);

  readonly priorityLabels: Record<Task['priority'], string> = {
    low: 'Baixa',
    medium: 'Média',
    high: 'Alta',
  };

  readonly icons: Record<ActivityType, string> = {
    created: 'add',
    moved: 'arrow_forward',
    edited: 'edit',
    priority: 'flag',
    commented: 'chat_bubble',
    attached: 'attach_file',
    deleted: 'delete',
  };

  readonly verbs: Record<ActivityType, string> = {
    created: 'criou',
    moved: 'moveu',
    edited: 'editou',
    priority: 'mudou a prioridade de',
    commented: 'comentou em',
    attached: 'anexou um arquivo em',
    deleted: 'excluiu',
  };

  // "Todos" e os projetos que têm alguma notificação, em ordem alfabética
  readonly projectOptions = computed<FilterOption<number | null>[]>(() => {
    const projects = new Map(this.notifications.items().map((a) => [a.project.id, a.project]));
    return [
      { value: null, label: 'Todos os projetos' },
      ...[...projects.values()]
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map((p) => ({ value: p.id, label: p.name, color: p.color })),
    ];
  });

  readonly chosenProject = signal<number | null>(null);

  // null = todos. Se o projeto escolhido não tem mais notificações, volta pra todos
  readonly projectFilter = computed(() => {
    const id = this.chosenProject();
    return this.projectOptions().some((o) => o.value === id) ? id : null;
  });

  readonly items = computed(() => {
    const id = this.projectFilter();
    return this.notifications.items().filter((a) => id === null || a.project.id === id);
  });

  readonly hasUnread = computed(() => this.items().some((a) => this.notifications.isUnread(a)));

  // Hoje / Ontem / Anteriores
  readonly groups = computed<Group[]>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startOfToday = today.getTime();

    const groups: Group[] = [
      { label: 'Hoje', items: [] },
      { label: 'Ontem', items: [] },
      { label: 'Anteriores', items: [] },
    ];

    for (const item of this.items()) {
      const time = new Date(item.createdAt).getTime();
      const index = time >= startOfToday ? 0 : time >= startOfToday - DAY ? 1 : 2;
      groups[index].items.push(item);
    }

    return groups.filter((g) => g.items.length);
  });

  private readonly relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

  toggle() {
    this.open.update((open) => !open);
    if (!this.open()) return;

    this.collab.load(); // pode ter chegado um pedido agora há pouco
    // abre na aba que tem novidade; com novidade nas duas, em Projetos
    if (this.notifications.unreadCount()) this.tab.set('projects');
    else if (this.requests().length) this.tab.set('collaborators');
  }

  // setas do teclado trocam de aba (são só duas, então qualquer uma vai pra outra)
  switchTab(event: Event) {
    event.preventDefault();
    this.tab.update((tab) => (tab === 'projects' ? 'collaborators' : 'projects'));
    this.host.nativeElement.querySelector<HTMLElement>(`#notifications-tab-${this.tab()}`)?.focus();
  }

  refuse(person: CollabPerson) {
    this.collab.remove(person, `Solicitação de ${person.name} recusada.`);
  }

  close() {
    this.open.set(false);
  }

  onDocumentPointerDown(event: PointerEvent) {
    if (!this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  initials(name: string) {
    const parts = name.trim().split(/\s+/);
    return (
      (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
    ).toUpperCase();
  }

  firstName(name: string) {
    return name.trim().split(/\s+/)[0];
  }

  timeAgo(iso: string) {
    const diff = new Date(iso).getTime() - Date.now();
    const minutes = Math.round(diff / 60_000);

    if (Math.abs(minutes) < 1) return 'agora';
    if (Math.abs(minutes) < 60) return this.relative.format(minutes, 'minute');

    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 24) return this.relative.format(hours, 'hour');

    return this.relative.format(Math.round(hours / 24), 'day');
  }
}
