import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CollabPersonView, withAvatar } from '../../../../shared/models/collaboration';
import { Project } from '../../../../shared/models/project';
import { AccountService } from '../../../../shared/services/account.service';
import { CollaborationService } from '../../../../shared/services/collaboration.service';
import { ProjectMembersModal } from './project-members-modal';

const PROJECT = {
  id: 7,
  name: 'Principal',
  color: 'purple',
  style: 'gradient',
  createdAt: '2026-11-01T12:00:00Z',
  columns: [
    { id: 71, name: 'Backlog' },
    { id: 72, name: 'A Fazer' },
    { id: 73, name: 'Concluído' },
  ],
} as Project;
const ANA: CollabPersonView = withAvatar({
  requestId: 1,
  userId: 1,
  name: 'Ana',
  since: '2026-12-01T12:00:00Z',
  projects: [
    {
      id: 7,
      name: 'Principal',
      color: 'purple',
      style: 'gradient',
      mine: true,
      owner: 'Eu',
      memberSince: '2026-12-22T12:00:00Z',
      isAdmin: false,
      blockedColumnIds: [73],
    },
  ],
});

describe('ProjectMembersModal', () => {
  let fixture: ComponentFixture<ProjectMembersModal>;
  let element: HTMLElement;
  const collab = {
    savePermissions: vi.fn().mockResolvedValue(true),
    removeFromProject: vi.fn().mockResolvedValue(true),
  };
  const account = {
    account: signal({ name: 'Felipe Silva', color: 'blue', photo: null }),
    publicName: signal('Felipe'),
  };

  async function click(selector: string) {
    element.querySelector<HTMLButtonElement>(selector)!.click();
    await fixture.whenStable();
  }

  // abre o "⋯" da Ana e escolhe uma opção (o menu fica fora da janela, no body)
  async function choose(option: string) {
    await click('[aria-label="Opções de Ana"]');
    const items = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
    items.find((item) => item.textContent!.includes(option))!.click();
    await fixture.whenStable();
  }

  async function open() {
    fixture = TestBed.createComponent(ProjectMembersModal);
    fixture.componentRef.setInput('project', PROJECT);
    fixture.componentRef.setInput('members', [ANA]);
    element = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: CollaborationService, useValue: collab },
        { provide: AccountService, useValue: account },
      ],
    });
  });

  it('shows since when the person is in the project', async () => {
    await open();

    expect(element.querySelectorAll('.person')[1].textContent).toContain('No projeto desde 22 de dez.');
  });

  it('counts me and shows who the admin is', async () => {
    await open();

    const [me, ana] = element.querySelectorAll('.person');
    expect(element.querySelector('.count')!.textContent).toContain('2 Pessoas');
    expect(me.textContent).toContain('Felipe');
    expect(me.querySelector('.admin')).not.toBeNull();
    expect(me.querySelector('button')).toBeNull(); // o admin não se remove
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

    expect(collab.savePermissions).toHaveBeenCalledWith(7, ANA, { isAdmin: false, blockedColumnIds: [71] });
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

  it('makes someone admin, who can touch every column', async () => {
    await open();
    await choose('Editar permissões');
    await click('app-admin-toggle input');

    const switches = [...element.querySelectorAll<HTMLInputElement>('.columns input')];
    expect(switches.every((s) => s.checked && s.disabled)).toBe(true);

    await click('.modal-footer .primary');
    expect(collab.savePermissions).toHaveBeenCalledWith(7, ANA, { isAdmin: true, blockedColumnIds: [] });
  });

  it('asks before removing, and stays there if it fails', async () => {
    await open();
    await choose('Remover do projeto');
    expect(collab.removeFromProject).not.toHaveBeenCalled();

    collab.removeFromProject.mockResolvedValueOnce(false);
    await click('.modal-footer .danger');
    expect(element.querySelector('h2')!.textContent).toContain('Remover Ana?');

    await click('.modal-footer .danger');
    expect(collab.removeFromProject).toHaveBeenLastCalledWith(7, ANA);
    expect(element.querySelector('.people')).not.toBeNull();
  });
});
