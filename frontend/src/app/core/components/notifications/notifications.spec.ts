import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CollabPerson } from '../../../shared/models/collaboration';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { Notifications } from './notifications';

const ANA: CollabPerson = {
  requestId: 5,
  userId: 2,
  name: 'Ana',
  since: '2026-12-20T10:00:00Z',
  projects: [],
};
const BIA: CollabPerson = { ...ANA, requestId: 6, name: 'Bia', since: '2026-12-10T10:00:00Z' };

describe('Notifications', () => {
  let fixture: ComponentFixture<Notifications>;
  let element: HTMLElement;
  const received = signal<CollabPerson[]>([]);
  const collab = { received, load: vi.fn(), accept: vi.fn(), remove: vi.fn() };

  beforeEach(async () => {
    localStorage.clear();
    vi.clearAllMocks();
    received.set([ANA]);

    await TestBed.configureTestingModule({
      imports: [Notifications],
      providers: [provideRouter([]), { provide: CollaborationService, useValue: collab }],
    }).compileComponents();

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

  it('counts collaboration requests on the bell even when notifications are off', () => {
    expect(element.querySelector('.badge')?.textContent).toBe('1');
  });

  it('lists the request with accept before refuse', async () => {
    await openPanel();

    const buttons = [...element.querySelectorAll<HTMLButtonElement>('.request button')];
    expect(element.querySelector('.request')?.textContent).toContain('Ana');
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Aceitar', 'Recusar']);
    expect(collab.load).toHaveBeenCalled();

    buttons[0].click();
    expect(collab.accept.mock.calls[0][0].requestId).toBe(5);
    buttons[1].click();
    expect(collab.remove.mock.calls[0][0].requestId).toBe(5);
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
    TestBed.inject(NotificationService).enabled.set(true);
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
    service.enabled.set(true);
    await openPanel();
    const total = service.unreadCount();

    await choose('Site institucional');
    const shown = [...element.querySelectorAll('.item .project')].map((p) => p.textContent?.trim());
    expect(shown.length).toBeGreaterThan(0);
    expect(new Set(shown)).toEqual(new Set(['Site institucional']));

    element.querySelector<HTMLButtonElement>('.link')!.click();
    await fixture.whenStable();
    expect(service.unreadCount()).toBe(total - shown.length);

    // fechar e abrir de novo mantém o filtro, e o campo mostra o mesmo projeto
    await openPanel();
    await openPanel();
    expect(element.querySelector('app-filter-select')?.textContent).toContain('Site institucional');

    await choose('Todos os projetos');
    expect(element.querySelectorAll('.item').length).toBe(service.items().length);
  });
});
