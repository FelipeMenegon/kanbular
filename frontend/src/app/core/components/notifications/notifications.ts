import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { NotificationService } from '../../../shared/services/notification.service';
import { ProjectService } from '../../../shared/services/project.service';
import { Activity, ActivityType } from '../../../shared/models/activity';
import { Task } from '../../../shared/models/task';

const DAY = 24 * 60 * 60 * 1000;

interface Group {
  label: string;
  items: Activity[];
}

@Component({
  selector: 'app-notifications',
  styleUrl: './notifications.scss',
  templateUrl: './notifications.html',
  host: {
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(document:keydown.escape)': 'close()',
  },
})
export class Notifications {
  readonly notifications = inject(NotificationService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly open = signal(false);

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

    for (const item of this.notifications.items()) {
      const time = new Date(item.createdAt).getTime();
      const index = time >= startOfToday ? 0 : time >= startOfToday - DAY ? 1 : 2;
      groups[index].items.push(item);
    }

    return groups.filter((g) => g.items.length);
  });

  private readonly relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

  toggle() {
    this.open.update((open) => !open);
  }

  close() {
    this.open.set(false);
  }

  onDocumentPointerDown(event: PointerEvent) {
    if (!this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  initials(name: string) {
    const parts = name.trim().split(/\s+/);
    return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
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
