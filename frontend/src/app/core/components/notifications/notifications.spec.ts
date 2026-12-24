import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, Subject } from 'rxjs';
import { Activity } from '../../../shared/models/activity';
import { CollabPerson, ProjectInvite } from '../../../shared/models/collaboration';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { ProjectPeopleService } from '../../../shared/services/project-people.service';
import { AuthService, SessionUser } from '../../../shared/services/auth.service';
import { RealtimeService } from '../../../shared/services/realtime.service';
import { Notifications } from './notifications';

const ANA: CollabPerson = {
  requestId: 5,
  userId: 2,
  name: 'Ana',
  avatar: { initials: 'AS', color: 'teal', photo: null },
  since: '2026-12-20T10:00:00Z',
  projects: [],
};
const BIA: CollabPerson = { ...ANA, requestId: 6, name: 'Bia', since: '2026-12-10T10:00:00Z' };

const INVITE: ProjectInvite = {
  id: 8,
  projectId: 3,
  projectName: 'Site institucional',
  color: 'teal',
  style: 'solid',
  inviterId: 2,
  inviter: 'Ana',
  inviterAvatar: { initials: 'AS', color: 'teal', photo: null },
  createdAt: '2026-12-21T10:00:00Z',
};

const activity = (id: number, project: string, change: Partial<Activity> = {}): Activity => ({
  id,
  type: 'edited',
  actor: { id: 2, name: 'Marina', avatar: { initials: 'MC', color: 'blue', photo: null } },
  project: { id: project.length, name: project, color: 'teal' },
  task: { id, title: `Task ${id}` },
  from: null,
  to: null,
  priority: null,
  createdAt: new Date(Date.now() - id * 60_000).toISOString(),
  read: false,
  ...change,
});

const ACTIVITIES = [
  activity(1, 'Kanbular', { type: 'moved', from: 'A Fazer', to: 'Revisão' }),
  activity(2, 'Site institucional'),
  activity(3, 'Kanbular', { read: true }),
];

describe('Notifications', () => {
  let fixture: ComponentFixture<Notifications>;
  let element: HTMLElement;
  const received = signal<CollabPerson[]>([]);
  const collab = { received, accept: vi.fn(), remove: vi.fn() };
  const invites = signal<ProjectInvite[]>([]);
  const people = { invites, accept: vi.fn(), refuse: vi.fn() };
  const added = new Subject<Activity>();
  const realtime = {
    connected: signal(true),
    reconnected: new Subject<void>(),
    on: (name: string) => (name === 'ActivityAdded' ? added : EMPTY),
  };
  let http: HttpTestingController;

  // liga o sino: a lista vem da API
  async function enable() {
    TestBed.inject(NotificationService).enabled.set(true);
    await fixture.whenStable();
    http.expectOne('/api/activities').flush(ACTIVITIES);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    localStorage.clear();
    vi.clearAllMocks();
    received.set([ANA]);
    invites.set([]);

    await TestBed.configureTestingModule({
      imports: [Notifications],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CollaborationService, useValue: collab },
        { provide: ProjectPeopleService, useValue: people },
        { provide: RealtimeService, useValue: realtime },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).user.set({ id: 1 } as SessionUser);

    TestBed.inject(NotificationService).enabled.set(false);
    fixture = TestBed.createComponent(Notifications);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  async function openPanel() {
    element.querySelector<HTMLButtonElement>('.bell')!.click();
    await fixture.whenStable();
  }

  async function choose(label: string) {
    element.querySelector<HTMLButtonElement>('app-filter-select button')!.click();
    await fixture.whenStable();
    [...element.querySelectorAll<HTMLElement>('[role="option"]')]
      .find((option) => option.textContent?.includes(label))!
      .click();
    await fixture.whenStable();
  }

  function selectedTab() {
    return element.querySelector('[role="tab"][aria-selected="true"]')?.id;
  }

  it('starts the time with a capital letter', () => {
    const ago = (minutes: number) =>
      fixture.componentInstance.timeAgo(new Date(Date.now() - minutes * 60_000).toISOString());

    expect([ago(0), ago(5), ago(120), ago(24 * 60)]).toEqual([
      'Agora',
      'Há 5 minutos',
      'Há 2 horas',
      'Ontem',
    ]);
  });

  it('counts collaboration requests on the bell even when notifications are off', () => {
    expect(element.querySelector('.badge')?.textContent).toBe('1');
  });

  it('shows the new Terms in the System tab until the person agrees, even with notifications off', async () => {
    const auth = TestBed.inject(AuthService);
    received.set([]);
    auth.user.set({ id: 1, newTerms: '2026-12-23' } as SessionUser);
    await openPanel();

    expect(element.querySelector('.badge')?.textContent).toBe('1');
    expect(selectedTab()).toBe('notifications-tab-system');
    expect(element.querySelector('.content')?.textContent).toContain('Os Termos de Uso mudaram');

    [...element.querySelectorAll<HTMLButtonElement>('.notice button')][0].click();
    const request = http.expectOne('/api/auth/me/terms');
    expect(request.request.body).toEqual({ version: '2026-12-23' });
    request.flush({ id: 1, newTerms: null });
    await fixture.whenStable();

    expect(element.querySelector('.badge')).toBeNull();
    expect(element.querySelector('.content')?.textContent).toContain('Nenhum aviso');
  });

  it('shows in the System tab that the email still has to be confirmed', async () => {
    received.set([]);
    TestBed.inject(AuthService).user.set({ id: 1, newTerms: null, confirmEmail: true } as SessionUser);
    await openPanel();

    expect(element.querySelector('.badge')?.textContent).toBe('1');
    expect(selectedTab()).toBe('notifications-tab-system');
    expect(element.querySelector('.content')?.textContent).not.toContain('Nenhum aviso');
    expect(element.querySelector('.notice a')?.getAttribute('href')).toBe('/confirm-email');
  });

  it('goes around the three tabs with the arrow keys', async () => {
    await openPanel();
    const press = async (key: string) => {
      element.querySelector('[role="tablist"]')!.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();
      return selectedTab()?.replace('notifications-tab-', '');
    };

    expect(selectedTab()).toBe('notifications-tab-collaborators'); // tem um pedido
    expect(await press('ArrowRight')).toBe('system');
    expect(await press('ArrowRight')).toBe('projects');
    expect(await press('ArrowLeft')).toBe('system');
  });

  it('lists the request with accept before refuse', async () => {
    await openPanel();

    const buttons = [...element.querySelectorAll<HTMLButtonElement>('.request button')];
    expect(element.querySelector('.request')?.textContent).toContain('Ana');
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Aceitar', 'Recusar']);

    buttons[0].click();
    expect(collab.accept.mock.calls[0][0].requestId).toBe(5);
    buttons[1].click();
    expect(collab.remove.mock.calls[0][0].requestId).toBe(5);
  });

  it('shows project invites next to the requests', async () => {
    invites.set([INVITE]);
    await openPanel();

    const [invite] = element.querySelectorAll('.request'); // o mais novo primeiro
    expect(invite.textContent!.replace(/\s+/g, ' ')).toContain('Ana convidou você para Site institucional');
    expect(element.querySelector('.badge')?.textContent).toBe('2');

    invite.querySelectorAll('button')[0].click();
    expect(people.accept).toHaveBeenCalledWith(INVITE);
    invite.querySelectorAll('button')[1].click();
    expect(people.refuse).toHaveBeenCalledWith(INVITE);
  });

  it('receives an activity live, replacing the one it updates', async () => {
    received.set([]);
    await enable();
    expect(element.querySelector('.badge')?.textContent).toBe('2');

    added.next(activity(4, 'Kanbular', { createdAt: new Date().toISOString() }));
    added.next(activity(3, 'Kanbular', { createdAt: new Date().toISOString() })); // a 3 já estava lida
    await openPanel();

    expect(element.querySelector('.badge')?.textContent).toBe('4');
    expect(element.querySelectorAll('.item').length).toBe(4);
    expect(element.querySelector('.detail')!.textContent).toContain('Revisão');
    expect(element.querySelector('.item app-avatar')!.textContent!.trim()).toBe('MC');
  });

  it('shows an empty message when there are no requests', async () => {
    received.set([]);
    await openPanel();
    element.querySelector<HTMLButtonElement>('#notifications-tab-collaborators')!.click();
    await fixture.whenStable();

    expect(element.querySelector('.requests')).toBeNull();
    expect(element.querySelector('.content')?.textContent).toContain('Nenhuma solicitação');
    expect(element.querySelector('.badge')).toBeNull();
  });

  it('orders the requests by newest or oldest', async () => {
    received.set([BIA, ANA]);
    await openPanel();
    const names = () =>
      [...element.querySelectorAll('.request strong')].map((name) => name.textContent);

    expect(names()).toEqual(['Ana', 'Bia']);
    await choose('Mais antigas');
    expect(names()).toEqual(['Bia', 'Ana']);
  });

  it('opens on the projects tab when there is unread activity', async () => {
    await enable();
    await openPanel();

    expect(selectedTab()).toBe('notifications-tab-projects');
    expect(element.querySelector('.request')).toBeNull();
  });

  it('switches tabs with the arrow keys', async () => {
    await openPanel();
    expect(selectedTab()).toBe('notifications-tab-collaborators');

    element
      .querySelector('[aria-selected="true"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await fixture.whenStable();
    expect(selectedTab()).toBe('notifications-tab-projects');
  });

  it('filters by project and marks only that project as read', async () => {
    const service = TestBed.inject(NotificationService);
    await enable();
    await openPanel();
    const total = service.unreadCount();

    await choose('Site institucional');
    const shown = [...element.querySelectorAll('.item .project')].map((p) => p.textContent?.trim());
    expect(shown.length).toBeGreaterThan(0);
    expect(new Set(shown)).toEqual(new Set(['Site institucional']));

    element.querySelector<HTMLButtonElement>('.link')!.click();
    await fixture.whenStable();
    expect(http.expectOne('/api/activities/read').request.body).toEqual({ ids: [2] });
    expect(service.unreadCount()).toBe(total - shown.length);

    // fechar e abrir de novo mantém o filtro, e o campo mostra o mesmo projeto
    await openPanel();
    await openPanel();
    expect(element.querySelector('app-filter-select')?.textContent).toContain('Site institucional');

    await choose('Todos os projetos');
    expect(element.querySelectorAll('.item').length).toBe(service.items().length);
  });
});
