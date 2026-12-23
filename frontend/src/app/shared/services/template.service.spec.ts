import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Template, TemplateCard, TemplateFilters } from '../models/template';
import { AuthService, SessionUser } from './auth.service';
import { TemplateService } from './template.service';

const FIRST: TemplateFilters = { search: '', category: '', sort: 'popular', mine: false };
const PAGE = { items: [{ id: 7, liked: false, likes: 0, columns: [] as TemplateCard['columns'] } as TemplateCard], total: 1 };

describe('TemplateService', () => {
  let templates: TemplateService;
  let http: HttpTestingController;

  // o app abrindo de novo (F5) com a conta deste id
  function start(userId: number) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).user.set({ id: userId } as SessionUser);
    templates = TestBed.inject(TemplateService);
    TestBed.tick();
  }

  const list = () => http.expectOne((r) => r.url === '/api/templates');
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  async function preloaded() {
    templates.preload();
    list().flush(PAGE);
    await settle();
  }

  beforeEach(() => {
    localStorage.clear();
    start(1);
  });

  afterEach(() => localStorage.clear());

  it('has the list ready before the page opens', async () => {
    await preloaded();
    expect(templates.seenPage(FIRST)).toEqual(PAGE);
  });

  it('shares the request when the page opens before the preload ends', async () => {
    templates.preload();
    const page = templates.list(FIRST, 0);
    list().flush(PAGE); // expectOne: foi um pedido só
    expect(await page).toEqual(PAGE);
  });

  it('still has the list after reloading, but only for the same account', async () => {
    await preloaded();
    start(1);
    expect(templates.seenPage(FIRST)).toEqual(PAGE);
    start(2);
    expect(templates.seenPage(FIRST)).toBeUndefined();
  });

  it('ignores the list saved in another language', async () => {
    await preloaded();
    const saved = JSON.parse(localStorage.getItem('kanbular-marketplace')!);
    localStorage.setItem('kanbular-marketplace', JSON.stringify({ ...saved, language: 'en' }));
    start(1);
    expect(templates.seenPage(FIRST)).toBeUndefined();
  });

  it('leaves nothing in the browser after logging out', async () => {
    await preloaded();
    TestBed.inject(AuthService).user.set(null);
    TestBed.tick();
    expect(localStorage.length).toBe(0);
  });

  it('loads the list again after a like', async () => {
    await preloaded();
    const liking = templates.toggleLike(PAGE.items[0], () => {});
    expect(templates.seenPage(FIRST)).toBeUndefined();

    http.expectOne('/api/templates/7/like').flush(null);
    await liking;
    list().flush({ ...PAGE, items: [{ ...PAGE.items[0], liked: true }] });
    await settle();
    expect(templates.seenPage(FIRST)?.items[0].liked).toBe(true);
  });

  it('preloads a template only once', async () => {
    templates.preloadTemplate(7);
    templates.preloadTemplate(7);
    http.expectOne('/api/templates/7').flush({ card: PAGE.items[0], columns: [] } as Template);
    await settle();
    templates.preloadTemplate(7);
    http.expectNone('/api/templates/7');
    expect(templates.seen(7)).toBeDefined();
  });
});
