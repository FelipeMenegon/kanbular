import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CollabPerson } from '../../../shared/models/collaboration';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import { CollaboratorsModal } from './collaborators-modal';

const person = (requestId: number, name: string, projects: CollabPerson['projects']): CollabPerson => ({
  requestId,
  userId: requestId,
  name,
  avatar: { initials: 'X', color: 'teal', photo: null },
  since: '2026-12-01T00:00:00Z',
  projects,
});
const blog = { id: 9, name: 'Blog', color: 'pink', style: 'solid', mine: false, owner: 'Carla', memberSince: null, isAdmin: false, blockedColumnIds: [] };
const project = (id: number, name: string): CollabPerson['projects'][number] => ({ ...blog, id, name });

describe('CollaboratorsModal', () => {
  let fixture: ComponentFixture<CollaboratorsModal>;
  let element: HTMLElement;
  const closeList = vi.fn();
  const openCode = vi.fn();
  const remove = vi.fn().mockResolvedValue(undefined);

  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }

  // o menu fica fora da janela, no body
  async function openMenu(name: string) {
    await click(element.querySelector<HTMLElement>(`[aria-label="Opções de ${name}"]`)!);
    return document.querySelector<HTMLElement>('[role="menuitem"]')!;
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    const collab = {
      collaborators: signal([person(1, 'Ana', [blog]), person(2, 'Bruno', []), person(3, 'Caio', [project(1, 'Um'), project(2, 'Dois'), project(3, 'Três')])]),
      received: signal([]),
      sent: signal([]),
      closeList,
      openCode,
      remove,
    };
    await TestBed.configureTestingModule({
      imports: [CollaboratorsModal],
      providers: [{ provide: CollaborationService, useValue: collab }],
    }).compileComponents();

    fixture = TestBed.createComponent(CollaboratorsModal);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('shows the shared projects right away, with the real owner', () => {
    const [ana, bruno] = element.querySelectorAll('.person-block');

    expect(ana.querySelector('.chip')?.textContent).toContain('Blog');
    expect(ana.querySelector('.chip')?.getAttribute('title')).toBe('Blog · Projeto de Carla');
    expect(ana.querySelector('.more')).toBeNull(); // cabem todos
    expect(bruno.querySelector('.chips')).toBeNull(); // sem projeto em comum, só o nome e a data
  });

  it('keeps the extra projects behind "+N"', async () => {
    const caio = element.querySelectorAll('.person-block')[2];
    const more = caio.querySelector<HTMLElement>('.more')!;
    const names = () => [...caio.querySelectorAll('.chip-name')].map((chip) => chip.textContent);

    expect(names()).toEqual(['Um']);
    expect(more.textContent).toContain('+2');

    await click(more);
    expect(names()).toEqual(['Um', 'Dois', 'Três']);
    expect(more.getAttribute('aria-expanded')).toBe('true');

    await click(more);
    expect(names()).toEqual(['Um']);
  });

  it('asks before removing someone from the menu', async () => {
    await click(await openMenu('Ana'));
    expect(remove).not.toHaveBeenCalled();
    expect(element.querySelector('.confirm')?.textContent).toContain('Ana');
    expect(document.activeElement?.textContent).toContain('Cancelar'); // rola até a pergunta

    await click(element.querySelector<HTMLElement>('.confirm .danger')!);
    expect(remove).toHaveBeenCalledOnce();
    expect(remove.mock.calls[0][0].name).toBe('Ana');
  });

  it('closes only the menu on Escape, and the window on the next one', async () => {
    const escape = () =>
      new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true, cancelable: true });

    (await openMenu('Ana')).dispatchEvent(escape());
    await fixture.whenStable();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(closeList).not.toHaveBeenCalled();

    document.dispatchEvent(escape());
    expect(closeList).toHaveBeenCalledOnce();
  });

  it('swaps this window for the code one on the main button', async () => {
    await click(element.querySelector<HTMLElement>('.modal-footer .primary')!);

    expect(closeList).toHaveBeenCalledOnce();
    expect(openCode).toHaveBeenCalledOnce();
  });
});
