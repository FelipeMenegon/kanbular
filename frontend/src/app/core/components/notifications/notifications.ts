import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { FilterOption, FilterSelect } from '../../../shared/components/filter-select/filter-select';
import { CollabPerson } from '../../../shared/models/collaboration';
import { AuthService, accountErrorMessage } from '../../../shared/services/auth.service';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { ProjectPeopleService } from '../../../shared/services/project-people.service';
import { ToastService } from '../../../shared/services/toast.service';
import { LEGAL } from '../../../shared/config/legal.config';
import { Activity, ActivityType } from '../../../shared/models/activity';
import { Task } from '../../../shared/models/task';
import { timeAgo } from '../../../shared/utils/time';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { locale, t } from '../../../shared/i18n/translate';

const DAY = 24 * 60 * 60 * 1000;

interface Group {
  label: string;
  items: Activity[];
}

const TABS = ['projects', 'collaborators', 'system'] as const;
type Tab = (typeof TABS)[number];
type RequestOrder = 'newest' | 'oldest';

@Component({
  selector: 'app-notifications',
  imports: [Avatar, FilterSelect, RouterLink, TranslatePipe],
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
  readonly projectPeople = inject(ProjectPeopleService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly open = signal(false);
  readonly tab = signal<Tab>('projects');

  // pedidos de colaboração e convites pra projetos: esperam uma resposta, então aparecem (e contam no
  // sino) mesmo com as notificações desligadas
  readonly requestOrder = signal<RequestOrder>('newest');
  readonly orderOptions: FilterOption<RequestOrder>[] = [
    { value: 'newest', label: t('Mais recentes primeiro') },
    { value: 'oldest', label: t('Mais antigas primeiro') },
  ];
  readonly requests = computed(() => {
    const direction = this.requestOrder() === 'newest' ? -1 : 1;
    const people = this.collab.received().map((person) => ({
      key: `person-${person.requestId}`,
      avatar: person.avatar,
      name: person.name,
      text: t('quer colaborar com você'),
      project: null,
      since: person.since,
      accept: () => this.collab.accept(person),
      refuse: () => this.refuse(person),
    }));
    const invites = this.projectPeople.invites().map((invite) => ({
      key: `project-${invite.id}`,
      avatar: invite.inviterAvatar,
      name: invite.inviter,
      text: t('convidou você para'),
      project: { name: invite.projectName, color: invite.color },
      since: invite.createdAt,
      accept: () => this.projectPeople.accept(invite),
      refuse: () => this.projectPeople.refuse(invite),
    }));
    return [...people, ...invites].sort(
      (a, b) => direction * (Date.parse(a.since) - Date.parse(b.since)),
    );
  });

  // os Termos mudaram depois do último aceite. Como os pedidos, espera uma
  // resposta: aparece mesmo com as notificações desligadas
  readonly newTerms = computed(() => this.auth.user()?.newTerms ?? null);
  readonly accepting = signal(false);
  readonly legal = LEGAL;

  // falta confirmar o e-mail: também espera uma resposta
  readonly confirmEmail = computed(() => !!this.auth.user()?.confirmEmail);

  // os avisos da aba Sistema
  readonly systemCount = computed(() => (this.newTerms() ? 1 : 0) + (this.confirmEmail() ? 1 : 0));

  readonly badgeCount = computed(
    () => this.notifications.unreadCount() + this.requests().length + this.systemCount(),
  );

  readonly priorityLabels: Record<Task['priority'], string> = {
    low: t('Baixa'),
    medium: t('Média'),
    high: t('Alta'),
  };

  readonly icons: Record<ActivityType, string> = {
    created: 'add',
    moved: 'arrow_forward',
    edited: 'edit',
    priority: 'flag',
    attached: 'attach_file',
    assigned: 'person_add',
    commented: 'chat_bubble',
    deleted: 'delete',
  };

  readonly verbs: Record<ActivityType, string> = {
    created: t('criou'),
    moved: t('moveu'),
    edited: t('editou'),
    priority: t('mudou a prioridade de'),
    attached: t('anexou um arquivo em'),
    assigned: t('escolheu o responsável de'),
    commented: t('comentou em'),
    deleted: t('excluiu'),
  };

  // "Todos" e os projetos que têm alguma notificação, em ordem alfabética
  readonly projectOptions = computed<FilterOption<number | null>[]>(() => {
    const projects = new Map(this.notifications.items().map((a) => [a.project.id, a.project]));
    return [
      { value: null, label: t('Todos os projetos') },
      ...[...projects.values()]
        .sort((a, b) => a.name.localeCompare(b.name, locale))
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

  readonly hasUnread = computed(() => this.items().some((a) => !a.read));

  // Hoje / Ontem / Anteriores
  readonly groups = computed<Group[]>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startOfToday = today.getTime();

    const groups: Group[] = [
      { label: t('Hoje'), items: [] },
      { label: t('Ontem'), items: [] },
      { label: t('Anteriores'), items: [] },
    ];

    for (const item of this.items()) {
      const time = new Date(item.createdAt).getTime();
      const index = time >= startOfToday ? 0 : time >= startOfToday - DAY ? 1 : 2;
      groups[index].items.push(item);
    }

    return groups.filter((g) => g.items.length);
  });

  readonly timeAgo = timeAgo;

  toggle() {
    this.open.update((open) => !open);
    if (!this.open()) return;

    // abre na primeira aba que tem novidade
    if (this.notifications.unreadCount()) this.tab.set('projects');
    else if (this.requests().length) this.tab.set('collaborators');
    else if (this.systemCount()) this.tab.set('system');
  }

  async acceptTerms(version: string) {
    if (this.accepting()) return;
    this.accepting.set(true);
    try {
      await this.auth.acceptTerms(version);
      this.toast.success(t('Obrigado! Você aceitou os novos Termos.'));
    } catch (error) {
      this.toast.error(accountErrorMessage(error));
    } finally {
      this.accepting.set(false);
    }
  }

  // setas do teclado trocam de aba, dando a volta no fim
  switchTab(event: Event, step: 1 | -1) {
    event.preventDefault();
    this.tab.update((tab) => TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]);
    this.host.nativeElement.querySelector<HTMLElement>(`#notifications-tab-${this.tab()}`)?.focus();
  }

  refuse(person: CollabPerson) {
    this.collab.remove(person, t('Solicitação de {name} recusada.', { name: person.name }));
  }

  close() {
    this.open.set(false);
  }

  onDocumentPointerDown(event: PointerEvent) {
    if (!this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  firstName(name: string) {
    return name.trim().split(/\s+/)[0];
  }
}
