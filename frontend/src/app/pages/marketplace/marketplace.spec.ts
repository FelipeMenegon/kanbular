import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Template, TemplateCard } from '../../shared/models/template';
import { AuthService, SessionUser } from '../../shared/services/auth.service';
import { ProjectService } from '../../shared/services/project.service';
import { TemplateService } from '../../shared/services/template.service';
import { Marketplace } from './marketplace';
import { TemplateDetail } from './template-detail/template-detail';
import { TemplateEditor } from './template-editor/template-editor';

@Component({ template: 'quadro' })
class Board {}

const API = '/api/templates';

const card = (change: Partial<TemplateCard> = {}): TemplateCard => ({
  id: 7,
  title: 'Mudar de vida',
  summary: 'Hábitos para recomeçar',
  category: 'personal',
  color: 'teal',
  style: 'solid',
  allowNewTasks: false,
  createdAt: '2026-12-22T10:00:00Z',
  updatedAt: '2026-12-22T10:00:00Z',
  author: { name: 'Bia', avatar: { initials: 'B', color: 'pink', photo: null } },
  official: false,
  mine: false,
  likes: 3,
  liked: false,
  uses: 1,
  comments: 0,
  columns: [{ name: 'Hoje', tasks: 1 }],
  ...change,
});

const template = (change: Partial<TemplateCard> = {}): Template => ({
  card: card(change),
  columns: [
    { key: 'c1', name: 'Hoje', tasks: [{ title: 'Ler', description: '10 páginas', priority: 'high' }] },
  ],
});

async function open(url: string) {
  // o guard de verdade, mas sem o de login
  const leave = routes.find((r) => r.path === 'marketplace/new')!.canDeactivate;
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: '', component: Board },
        { path: 'marketplace', component: Marketplace },
        { path: 'marketplace/new', component: TemplateEditor, canDeactivate: leave },
        { path: 'marketplace/:id', component: TemplateDetail },
        { path: 'marketplace/:id/edit', component: TemplateEditor, canDeactivate: leave },
      ]),
      provideHttpClient(),
      provideHttpClientTesting(),
    ],
  });
  vi.spyOn(TestBed.inject(AuthService), 'loggedIn').mockReturnValue(true);

  const http = TestBed.inject(HttpTestingController);
  const harness = await RouterTestingHarness.create(url);
  const page = harness.routeNativeElement!;
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  };

  return {
    http,
    harness,
    settle,
    router: TestBed.inject(Router),
    text: () => harness.routeNativeElement!.textContent!.replace(/\s+/g, ' '),
    el: <T extends HTMLElement>(selector: string) =>
      harness.routeNativeElement!.querySelector<T>(selector)!,
    all: (selector: string) => [...page.querySelectorAll<HTMLElement>(selector)],
    async answer(method: string, path: string, body: unknown, status = 200) {
      const request = await vi.waitFor(() =>
        http.expectOne((r) => r.method === method && r.url === API + path),
      );
      request.flush(body as object, { status, statusText: String(status) });
      await settle();
      return request.request;
    },
    async click(label: string) {
      const root = harness.routeNativeElement!;
      const button = [...root.querySelectorAll<HTMLElement>('button, a')].find((b) =>
        `${b.getAttribute('aria-label') ?? ''} ${b.textContent}`.includes(label),
      );
      if (!button) throw new Error(`Sem botão "${label}"`);
      button.click();
      await settle();
    },
    async type(selector: string, value: string) {
      const field = harness.routeNativeElement!.querySelector<HTMLInputElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
      await settle();
    },
  };
}

// o jsdom não tem showModal
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
});

describe('Marketplace', () => {
  it('asks the API for the filters in the address and shows the cards', async () => {
    const page = await open('/marketplace?category=health&sort=likes&search=vida');

    const request = await page.answer('GET', '', { items: [card()], total: 1 });

    expect(request.params.get('category')).toBe('health');
    expect(request.params.get('sort')).toBe('likes');
    expect(request.params.get('search')).toBe('vida');
    expect(page.text()).toContain('Mudar de vida');
    expect(page.text()).toContain('Só modificar');
  });

  it('marks only the templates made by Kanbular as official', async () => {
    const page = await open('/marketplace');
    const author = { ...card().author, name: 'Kanbular' }; // qualquer um pode usar esse nome
    await page.answer('GET', '', {
      items: [card({ official: true, author }), card({ id: 8, author })],
      total: 2,
    });

    const [official, community] = page.all('app-template-card').map((c) => c.textContent);
    expect(official).toContain('Oficial');
    expect(community).not.toContain('Oficial');
  });

  it('likes from the card without opening the template', async () => {
    const page = await open('/marketplace');
    await page.answer('GET', '', { items: [card(), card({ id: 8, title: 'Outro' })], total: 2 });
    const like = () => page.el('.like');

    like().click();
    await page.answer('PUT', '/7/like', null);
    expect(like().getAttribute('aria-pressed')).toBe('true');
    expect(like().textContent).toContain('4');
    expect(page.all('.like')[1].textContent).toContain('3'); // só o card clicado
    expect(page.router.url).toBe('/marketplace');

    like().click();
    await page.answer('DELETE', '/7/like', null, 500);
    expect(like().textContent).toContain('4'); // a API recusou: volta
  });

  it('puts the chosen category in the address and searches again', async () => {
    const page = await open('/marketplace?category=inventada');
    const first = await page.answer('GET', '', { items: [], total: 0 });
    expect(first.params.get('category')).toBe('');
    expect(page.text()).toContain('Ainda não há templates');

    await page.click('Estudos');
    const request = await page.answer('GET', '', { items: [], total: 0 });

    expect(request.params.get('category')).toBe('studies');
    expect(page.router.url).toBe('/marketplace?category=studies');
    expect(page.text()).toContain('Nenhum template encontrado');
  });

  it('adds the next page without repeating a card', async () => {
    const page = await open('/marketplace');
    await page.answer('GET', '', { items: [card({ id: 1 }), card({ id: 2 })], total: 3 });

    await page.click('Ver mais templates');
    const request = await page.answer('GET', '', {
      items: [card({ id: 2 }), card({ id: 3 })],
      total: 3,
    });

    expect(request.params.get('page')).toBe('1');
    expect(page.all('app-template-card')).toHaveLength(3);
  });

  it('shows gray cards while loading, and never together with the real ones', async () => {
    const page = await open('/marketplace');
    expect(page.el('[role="status"]').getAttribute('aria-label')).toBe('Carregando templates');
    expect(page.all('app-template-card-skeleton').length).toBeGreaterThan(0);

    await page.answer('GET', '', { items: [card()], total: 1 });
    expect(page.all('app-template-card-skeleton')).toHaveLength(0);
    expect(page.all('app-template-card')).toHaveLength(1);
  });

  it('turns the old cards gray only when the new filter takes a while', async () => {
    const page = await open('/marketplace');
    await page.answer('GET', '', { items: [card()], total: 1 });

    await page.click('Estudos');
    expect(page.all('app-template-card')).toHaveLength(1); // resposta rápida não pisca

    await vi.waitFor(() => expect(page.all('app-template-card')).toHaveLength(0));
    expect(page.all('app-template-card-skeleton').length).toBeGreaterThan(0);

    await page.answer('GET', '', { items: [card({ id: 8 })], total: 1 });
    await new Promise((resolve) => setTimeout(resolve, 200)); // o atraso não apaga o que chegou
    await page.settle();
    expect(page.all('app-template-card')).toHaveLength(1);
  });

  it('shows a list already seen right away, and updates it when the API answers', async () => {
    const page = await open('/marketplace');
    await page.answer('GET', '', { items: [card()], total: 1 });
    await page.click('Estudos');
    await page.answer('GET', '', { items: [], total: 0 });

    await page.click('Todas');
    expect(page.all('app-template-card')).toHaveLength(1);
    await page.answer('GET', '', { items: [card({ likes: 9 })], total: 1 });
    expect(page.el('.like').textContent).toContain('9');
  });

  it('keeps a like made while the seen list was being updated', async () => {
    const page = await open('/marketplace');
    await page.answer('GET', '', { items: [card()], total: 1 });
    await page.click('Estudos');
    await page.answer('GET', '', { items: [], total: 0 });
    await page.click('Todas');

    page.el('.like').click();
    await page.answer('GET', '', { items: [card()], total: 1 }); // saiu antes da curtida
    await page.answer('PUT', '/7/like', null);
    expect(page.el('.like').getAttribute('aria-pressed')).toBe('true');
  });

  it('does not show to one account what another one saw', async () => {
    const page = await open('/marketplace');
    await page.answer('GET', '', { items: [card({ liked: true })], total: 1 });
    const templates = TestBed.inject(TemplateService);
    const filters = { search: '', category: '', sort: 'popular', mine: false } as const;
    expect(templates.seenPage(filters)).toBeDefined();

    TestBed.inject(AuthService).user.set({ id: 2 } as SessionUser);
    expect(templates.seenPage(filters)).toBeUndefined();
  });

  it('offers to try again when loading fails', async () => {
    const page = await open('/marketplace');
    await page.answer('GET', '', null, 500);
    expect(page.text()).toContain('Não foi possível carregar os templates');

    await page.click('Tentar de novo');
    await page.answer('GET', '', { items: [card()], total: 1 });
    expect(page.all('app-template-card')).toHaveLength(1);
  });
});

describe('TemplateDetail', () => {
  it('shows the page in gray while loading', async () => {
    const page = await open('/marketplace/7');
    expect(page.el('[role="status"]').getAttribute('aria-label')).toBe('Carregando template');
    expect(page.el('app-template-board-skeleton')).not.toBeNull();

    await page.answer('GET', '/7', template());
    expect(page.el('app-template-board-skeleton')).toBeNull();
  });

  it('likes right away and goes back if the API refuses', async () => {
    const page = await open('/marketplace/7');
    await page.answer('GET', '/7', template());
    const like = () => page.el('.like');

    await page.click('Curtir');
    expect(like().getAttribute('aria-pressed')).toBe('true');
    expect(like().textContent).toContain('4');

    await page.answer('PUT', '/7/like', null, 500);
    expect(like().getAttribute('aria-pressed')).toBe('false');
    expect(like().textContent).toContain('3');
  });

  it('opens the board of the new project after using it', async () => {
    const page = await open('/marketplace/7');
    await page.answer('GET', '/7', template());
    expect(page.text()).not.toContain('Excluir');

    await page.click('Usar template');
    await page.answer('POST', '/7/use', { id: 42, name: 'Mudar de vida', people: [], columns: [] });

    await vi.waitFor(() => expect(page.router.url).toBe('/'));
    expect(TestBed.inject(ProjectService).activeProjectId()).toBe(42);
  });

  it('reports the template, asking for details only when the reason does not say enough', async () => {
    const page = await open('/marketplace/7');
    await page.answer('GET', '/7', template());
    await page.click('Denunciar');
    const submit = () => page.el<HTMLButtonElement>('app-report-dialog [type="submit"]');
    const choose = async (label: string) => {
      const option = [...page.el('app-report-dialog').querySelectorAll('label')].find((l) =>
        l.textContent!.includes(label),
      )!;
      option.querySelector('input')!.click();
      await page.settle();
    };
    expect(submit().disabled).toBe(true);

    await choose('Outro motivo');
    expect(submit().disabled).toBe(true);
    await page.type('app-report-dialog textarea', ' É golpe ');
    submit().click();
    const { body } = await page.answer('POST', '/7/report', null, 204);

    expect(body).toEqual({ reason: 'other', details: 'É golpe' });
    expect(page.el('app-report-dialog')).toBeNull();
  });

  it('does not offer to report what is mine or from Kanbular', async () => {
    for (const change of [{ mine: true }, { official: true }]) {
      TestBed.resetTestingModule();
      const page = await open('/marketplace/7');
      await page.answer('GET', '/7', template(change));
      expect(page.text()).not.toContain('Denunciar');
    }
  });

  it('says when the template no longer exists', async () => {
    const page = await open('/marketplace/7');
    await page.answer('GET', '/7', null, 404);
    expect(page.text()).toContain('Template não encontrado');
  });
});

describe('TemplateEditor', () => {
  const addTask = async (page: Awaited<ReturnType<typeof open>>, title: string) => {
    await page.click('Adicionar tarefa');
    const field = page.el<HTMLInputElement>('[data-new-task]');
    field.value = title;
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    field.dispatchEvent(new Event('blur'));
    await page.harness.fixture.whenStable();
  };

  it('shows what is missing instead of publishing', async () => {
    const page = await open('/marketplace/new');

    await page.click('Publicar');

    page.http.expectNone(API);
    expect(page.text()).toContain('Dê um título ao template');
    expect(page.text()).toContain('Escolha uma categoria');
    expect(page.text()).toContain('Adicione pelo menos uma tarefa');
  });

  it('publishes the board and goes to the template page without asking to leave', async () => {
    const page = await open('/marketplace/new');
    await page.type('input[aria-describedby="title-error"]', ' Mudar de vida ');
    await page.type('textarea', 'Hábitos');
    await page.click('Categoria');
    page.all('[role="option"]')[0].click();
    await page.settle();
    await addTask(page, 'Beber água');

    await page.click('Publicar');
    const { body } = await page.answer('POST', '', template({ mine: true }));

    expect(body).toMatchObject({ title: 'Mudar de vida', category: 'personal', allowNewTasks: true });
    expect(body.columns.map((c: { key: string }) => c.key)).toEqual([
      'backlog',
      'todo',
      'in-progress',
      'done',
    ]);
    expect(body.columns[0].tasks).toEqual([
      { title: 'Beber água', description: '', priority: 'medium' },
    ]);
    await vi.waitFor(() => expect(page.router.url).toBe('/marketplace/7'));
  });

  it('asks before leaving with something not published', async () => {
    const page = await open('/marketplace/new');
    await page.type('textarea', 'Quase pronto');

    let left = page.router.navigateByUrl('/');
    await vi.waitFor(() => expect(page.text()).toContain('Sair sem publicar?'));
    await page.click('Cancelar');
    expect(await left).toBe(false);
    expect(page.router.url).toBe('/marketplace/new');

    left = page.router.navigateByUrl('/');
    await vi.waitFor(() => expect(page.text()).toContain('Sair sem publicar?'));
    page.el('app-dialog form').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(await left).toBe(true);
  });

  it('leaves without asking when nothing changed', async () => {
    const page = await open('/marketplace/7/edit');
    await page.answer('GET', '/7', template({ mine: true }));
    expect(page.el<HTMLInputElement>('input').value).toBe('Mudar de vida');

    expect(await page.router.navigateByUrl('/')).toBe(true);
  });

  it('sends whoever is not the creator to the template page', async () => {
    const page = await open('/marketplace/7/edit');
    await page.answer('GET', '/7', template());
    await vi.waitFor(() => expect(page.router.url).toBe('/marketplace/7'));
  });
});
