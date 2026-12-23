import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Project, ProjectPerson, ProjectRole } from '../../../../shared/models/project';
import { AccountService } from '../../../../shared/services/account.service';
import { AuthService } from '../../../../shared/services/auth.service';
import { CollaborationService } from '../../../../shared/services/collaboration.service';
import { ProjectPeopleService } from '../../../../shared/services/project-people.service';
import { ProjectMembersModal } from './project-members-modal';

const person = (userId: number, name: string, role: ProjectRole, more: Partial<ProjectPerson> = {}): ProjectPerson => ({
  userId,
  name,
  avatar: { initials: name[0], color: 'teal', photo: null },
  role,
  since: '2026-12-22T12:00:00Z',
  canInvite: false,
  blockedColumnIds: [],
  ...more,
});

const ME = 9;
const ANA = person(1, 'Ana', 'member', { blockedColumnIds: [73] });
const BIA = person(2, 'Bia', 'admin');

// o projeto do ponto de vista do dono (eu), com a Ana
const PROJECT = {
  id: 7,
  name: 'Site',
  color: 'purple',
  style: 'gradient',
  createdAt: '2026-11-01T12:00:00Z',
  isMain: false,
  fromTemplate: false,
  tasksLocked: false,
  columns: [
    { id: 71, name: 'Backlog' },
    { id: 72, name: 'A Fazer' },
    { id: 73, name: 'Concluído' },
  ],
  role: 'owner',
  canInvite: true,
  blockedColumnIds: [],
  people: [person(ME, 'Felipe Silva', 'owner'), ANA],
  invites: [{ ...person(3, 'Caio', 'member'), id: 30, createdAt: '2026-12-20T12:00:00Z' }],
} as unknown as Project;

describe('ProjectMembersModal', () => {
  let fixture: ComponentFixture<ProjectMembersModal>;
  let element: HTMLElement;
  const projectPeople = {
    savePermissions: vi.fn().mockResolvedValue(true),
    remove: vi.fn().mockResolvedValue(true),
    invite: vi.fn().mockResolvedValue(true),
    cancelInvite: vi.fn().mockResolvedValue(true),
    leave: vi.fn(),
  };
  const collab = {
    collaborators: signal([ANA, person(3, 'Caio', 'member'), person(4, 'Duda', 'member')]),
    openCode: vi.fn(),
  };
  const account = {
    account: signal({ name: 'Felipe Silva', color: 'blue', photo: null }),
    publicName: signal('Felipe'),
  };

  async function click(selector: string) {
    element.querySelector<HTMLButtonElement>(selector)!.click();
    await fixture.whenStable();
  }

  async function clickText(text: string) {
    [...element.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!.click();
    await fixture.whenStable();
  }

  // abre o "⋯" de alguém e escolhe uma opção (o menu fica fora da janela, no body)
  async function choose(option: string, name = 'Ana') {
    await click(`[aria-label="Opções de ${name}"]`);
    const items = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
    items.find((item) => item.textContent!.includes(option))!.click();
    await fixture.whenStable();
  }

  const toggles = () => [...element.querySelectorAll<HTMLInputElement>('app-permission-toggle input')];
  const names = () => [...element.querySelectorAll('.person h3')].map((h) => h.textContent!.trim().split(/\s+/)[0]);

  async function open(project: Partial<Project> = {}) {
    fixture = TestBed.createComponent(ProjectMembersModal);
    fixture.componentRef.setInput('project', { ...PROJECT, ...project });
    element = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: ProjectPeopleService, useValue: projectPeople },
        { provide: CollaborationService, useValue: collab },
        { provide: AccountService, useValue: account },
        { provide: AuthService, useValue: { user: signal({ id: ME }) } },
      ],
    });
  });

  it('shows since when the person is in the project', async () => {
    await open();

    expect(element.querySelectorAll('.person')[1].textContent).toContain('No projeto desde 22 de dez.');
  });

  it('counts me and shows who the owner is', async () => {
    await open();

    const [me, ana] = element.querySelectorAll('.person');
    expect(element.querySelector('.count')!.textContent).toContain('2 Pessoas');
    expect(me.textContent).toContain('Felipe');
    expect(me.querySelector('.admin')!.textContent).toContain('Dono');
    expect(me.querySelector('button')).toBeNull(); // o dono não se remove
    expect(ana.querySelector('.admin')).toBeNull();
    expect(ana.textContent).toContain('Mexe em 2 de 3 colunas');
  });

  it('closes only the menu on Escape, and the window on the next one', async () => {
    await open();
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    const escape = () =>
      new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true, cancelable: true });

    await click('[aria-label="Opções de Ana"]');
    document.querySelector('[role="menuitem"]')!.dispatchEvent(escape());
    await fixture.whenStable();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(closed).not.toHaveBeenCalled();

    document.dispatchEvent(escape());
    expect(closed).toHaveBeenCalledOnce();
  });

  it('saves the columns the person cannot touch', async () => {
    await open();
    await choose('Editar permissões');

    const switches = element.querySelectorAll<HTMLInputElement>('.columns input');
    expect([...switches].map((s) => s.checked)).toEqual([true, true, false]);

    switches[0].click();
    switches[2].click();
    await fixture.whenStable(); // o "Salvar" só acende depois da mudança
    await click('.modal-footer .primary');

    expect(projectPeople.savePermissions).toHaveBeenCalledWith(PROJECT, ANA, {
      isAdmin: false,
      canInvite: false,
      blockedColumnIds: [71],
    });
    expect(element.querySelector('.people')).not.toBeNull(); // voltou pras pessoas
  });

  it('sums up the draft under the name, and only saves when something changed', async () => {
    await open();
    await choose('Editar permissões');

    const header = element.querySelector('.modal-header')!;
    const save = element.querySelector<HTMLButtonElement>('.modal-footer .primary')!;
    expect(header.querySelector('h2')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Permissões de Ana');
    expect(header.querySelector('p')!.textContent).toBe('Mexe em 2 de 3 colunas');
    expect(element.querySelectorAll('.view-only').length).toBe(1);
    expect(save.disabled).toBe(true);

    await click('.text-button'); // bloquear todas
    expect(header.querySelector('p')!.textContent).toBe('Só visualiza');
    expect(save.disabled).toBe(false);

    await click('.text-button'); // liberar todas
    expect(header.querySelector('p')!.textContent).toBe('Mexe em todas as colunas');

    await click('.columns li:last-child input'); // de volta ao que estava salvo
    expect(save.disabled).toBe(true);
  });

  it('makes someone admin, already allowed to invite', async () => {
    await open();
    await choose('Editar permissões');
    expect(toggles().length).toBe(1); // membro comum não tem a chave de convidar

    await click('app-permission-toggle input');
    const switches = [...element.querySelectorAll<HTMLInputElement>('.columns input')];
    expect(switches.every((s) => s.checked && s.disabled)).toBe(true);
    expect(toggles().map((t) => t.checked)).toEqual([true, true]);

    await click('.modal-footer .primary');
    expect(projectPeople.savePermissions).toHaveBeenCalledWith(PROJECT, ANA, {
      isAdmin: true,
      canInvite: true,
      blockedColumnIds: [],
    });
  });

  it('lets the owner turn the invite permission of an admin on and off', async () => {
    const project = { people: [PROJECT.people[0], { ...BIA, canInvite: true }] } as Partial<Project>;
    await open(project);
    await choose('Editar permissões', 'Bia');

    toggles()[1].click();
    await fixture.whenStable();
    await click('.modal-footer .primary');

    expect(projectPeople.savePermissions.mock.calls[0][2]).toEqual({
      isAdmin: true,
      canInvite: false,
      blockedColumnIds: [],
    });
  });

  it('asks before removing, and stays there if it fails', async () => {
    await open();
    await choose('Remover do projeto');
    expect(projectPeople.remove).not.toHaveBeenCalled();

    projectPeople.remove.mockResolvedValueOnce(false);
    await click('.modal-footer .danger');
    expect(element.querySelector('h2')!.textContent).toContain('Remover Ana?');

    await click('.modal-footer .danger');
    expect(projectPeople.remove).toHaveBeenLastCalledWith(PROJECT, ANA);
    expect(element.querySelector('.people')).not.toBeNull();
  });

  it('invites only collaborators who are not here nor invited yet', async () => {
    await open();
    await clickText('Convidar');
    expect(names()).toEqual(['Duda']); // a Ana já está, o Caio já foi convidado

    await click('[aria-label="Convidar Duda"]');
    expect(projectPeople.invite.mock.calls[0][1]).toMatchObject({ userId: 4 });
    expect(element.querySelector('.people')).not.toBeNull(); // era a última: volta pra lista
  });

  it('goes straight to inviting when there is nobody else in the project', async () => {
    await open({ people: [PROJECT.people[0]], invites: [] });
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    expect(element.querySelector('h2')!.textContent).toContain('Convidar pessoas');
    expect(names()).toEqual(['Ana', 'Caio', 'Duda']);

    // convidou um e ainda tem gente: continua na mesma tela
    await click('[aria-label="Convidar Ana"]');
    fixture.componentRef.setInput('project', { ...PROJECT, people: [PROJECT.people[0]] });
    await fixture.whenStable();
    expect(names()).toEqual(['Ana', 'Duda']); // o Caio agora está convidado

    // sozinho de novo: "Cancelar" fecha, em vez de voltar pra uma lista só comigo
    fixture.componentRef.setInput('project', { ...PROJECT, people: [PROJECT.people[0]], invites: [] });
    await fixture.whenStable();
    await clickText('Cancelar');
    expect(closed).toHaveBeenCalledOnce();
  });

  it('lists who has not answered yet, and cancels the invite', async () => {
    await open();
    expect(element.querySelector('.pending')!.textContent).toContain('Caio');

    await click('[aria-label="Cancelar convite de Caio"]');
    expect(projectPeople.cancelInvite).toHaveBeenCalledWith(PROJECT.invites[0]);
  });

  it('an admin manages members, but not other admins nor who is admin', async () => {
    await open({
      role: 'admin',
      canInvite: false,
      invites: [],
      people: [person(5, 'Dono', 'owner'), person(ME, 'Felipe', 'admin'), BIA, ANA],
    });

    expect(element.querySelector('[aria-label="Opções de Bia"]')).toBeNull();
    expect(element.querySelector('[aria-label="Opções de Dono"]')).toBeNull();
    expect([...element.querySelectorAll('.modal-footer button')].map((b) => b.textContent)).toHaveLength(1); // só "Sair"

    await choose('Editar permissões');
    expect(toggles()).toEqual([]);
  });

  it('a member only sees the people, and can leave', async () => {
    await open({
      role: 'member',
      canInvite: false,
      invites: [],
      blockedColumnIds: [71, 72, 73],
      people: [person(5, 'Dono', 'owner'), person(ME, 'Felipe', 'member')],
    });

    expect(element.querySelector('.person-menu')).toBeNull();
    expect(element.querySelectorAll('.person')[1].textContent).toContain('Só visualiza');

    await clickText('Sair do projeto');
    expect(projectPeople.leave).not.toHaveBeenCalled(); // pergunta antes
    await click('.modal-footer .danger');
    expect(projectPeople.leave).toHaveBeenCalled();
  });
});
