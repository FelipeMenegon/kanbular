import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Service, effect, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../config/api.config';
import { Project, localColumn, localColumnName } from '../models/project';
import {
  ReportReason,
  SaveTemplate,
  Template,
  TemplateCard,
  TemplateComment,
  TemplateFilters,
} from '../models/template';
import { AuthService } from './auth.service';
import { ProjectService } from './project.service';
import { ToastService } from './toast.service';
import { language, t } from '../i18n/translate';

export interface TemplatePage {
  items: TemplateCard[];
  total: number;
}

// a lista que abre junto com o Marketplace, sem nenhum filtro
const FIRST: TemplateFilters = { search: '', category: '', sort: 'popular', mine: false };
const FIRST_KEY = JSON.stringify(FIRST);

// Ela também fica neste navegador, pra aparecer na hora ao recarregar. Mudou o
// formato do TemplateCard? Aumente o "v": o que foi guardado antes é ignorado.
const STORAGE_KEY = 'kanbular-marketplace';
const STORAGE_VERSION = 2;

// As chamadas do Marketplace. O estado fica em cada página; daqui só sobrevive o
// que já foi visto, pra voltar mostrar na hora enquanto a API confere de novo.
@Service()
export class TemplateService {
  private http = inject(HttpClient);
  private projects = inject(ProjectService);
  private toast = inject(ToastService);
  private auth = inject(AuthService);
  private apiUrl = `${API_URL}/templates`;

  private readonly pages = new Map<string, TemplatePage>(); // só a primeira página de cada filtro
  private readonly boards = new Map<number, Template>();
  // pedidos a caminho: quem pedir o mesmo espera o mesmo
  private readonly loadingPages = new Map<string, Promise<TemplatePage>>();
  private readonly loadingBoards = new Map<number, Promise<Template>>();
  private owner?: number; // de quem é o que está guardado

  // Muda quando algo muda aqui (curtida, edição...). Uma resposta pedida antes
  // disso está velha: não é guardada nem troca o que está na tela.
  version = 0;

  constructor() {
    // saiu da conta: não deixa a lista guardada no navegador
    let wasIn = false;
    effect(() => {
      const loggedIn = this.auth.loggedIn();
      if (wasIn && !loggedIn) localStorage.removeItem(STORAGE_KEY);
      wasIn = loggedIn;
    });
  }

  seenPage(filters: TemplateFilters) {
    this.checkOwner();
    const key = JSON.stringify(filters);
    return this.pages.get(key) ?? (key === FIRST_KEY ? this.stored() : undefined);
  }

  // Busca a lista antes de abrirem o Marketplace: o clique já encontra ela pronta
  preload() {
    this.checkOwner();
    if (this.owner !== undefined && !this.pages.has(FIRST_KEY)) this.list(FIRST, 0).catch(() => {});
  }

  // o mouse passou no card: adianta o template, que costuma ser o próximo clique
  preloadTemplate(id: number) {
    if (!this.seen(id)) this.get(id).catch(() => {});
  }

  seen(id: number) {
    this.checkOwner();
    return this.boards.get(id);
  }

  // entrou outra conta: "curtido" e "meu" eram da anterior
  private checkOwner() {
    const owner = this.auth.user()?.id;
    if (owner === this.owner) return;
    this.owner = owner;
    this.forget();
  }

  private forget() {
    this.version++;
    this.pages.clear();
    this.boards.clear();
    this.loadingPages.clear();
    this.loadingBoards.clear();
  }

  // eu mudei algo: o que estava guardado ficou velho
  private changed() {
    this.forget();
    localStorage.removeItem(STORAGE_KEY);
  }

  private stored(): TemplatePage | undefined {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
      return saved?.v === STORAGE_VERSION && saved.owner === this.owner && saved.language === language
        ? saved.page : undefined;
    } catch {
      return undefined;
    }
  }

  private store(page: TemplatePage) {
    if (this.owner === undefined) return;
    try {
      const saved = { v: STORAGE_VERSION, owner: this.owner, language, page };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // sem espaço no navegador: só não aparece na hora ao recarregar
    }
  }

  list(filters: TemplateFilters, page: number) {
    this.checkOwner();
    if (page) return this.fetchPage(filters, page);
    return share(this.loadingPages, JSON.stringify(filters), () => this.fetchPage(filters, 0));
  }

  get(id: number) {
    this.checkOwner();
    return share(this.loadingBoards, id, () => this.fetchTemplate(id));
  }

  private async fetchPage(filters: TemplateFilters, page: number) {
    const version = this.version;
    const received = await firstValueFrom(
      this.http.get<TemplatePage>(this.apiUrl, { params: { ...filters, page } }),
    );
    const result = { ...received, items: received.items.map(localCard) };
    if (!page && version === this.version) {
      const key = JSON.stringify(filters);
      this.pages.set(key, result);
      if (key === FIRST_KEY) this.store(result);
    }
    return result;
  }

  private async fetchTemplate(id: number) {
    const version = this.version;
    try {
      const template = localTemplate(
        await firstValueFrom(this.http.get<Template>(`${this.apiUrl}/${id}`)),
      );
      if (version === this.version) this.boards.set(id, template);
      return template;
    } catch (error) {
      this.boards.delete(id); // pode ter sido excluído
      throw error;
    }
  }

  // id null = publica um novo
  async save(id: number | null, template: SaveTemplate) {
    const saved = await firstValueFrom(
      id === null
        ? this.http.post<Template>(this.apiUrl, template)
        : this.http.put<Template>(`${this.apiUrl}/${id}`, template),
    );
    this.changed();
    this.preload();
    return localTemplate(saved);
  }

  async remove(id: number) {
    await firstValueFrom(this.http.delete<void>(`${this.apiUrl}/${id}`));
    this.changed();
    this.preload();
  }

  // cria a cópia em "Meus Projetos" e já deixa ela como o projeto aberto
  async use(id: number) {
    const project = await firstValueFrom(this.http.post<Project>(`${this.apiUrl}/${id}/use`, null));
    this.changed(); // o contador de quem usou
    this.preload();
    this.projects.open(project);
    return project;
  }

  // Muda na tela na hora e desfaz se a API recusar. "patch" aplica a mudança no
  // card que a página guarda.
  async toggleLike(
    { id, liked }: TemplateCard,
    patch: (change: (card: TemplateCard) => TemplateCard) => void,
  ) {
    const url = `${this.apiUrl}/${id}/like`;
    const show = (on: boolean) =>
      patch((card) =>
        card.liked === on ? card : { ...card, liked: on, likes: card.likes + (on ? 1 : -1) },
      );

    show(!liked);
    this.changed();
    try {
      await firstValueFrom(liked ? this.http.delete<void>(url) : this.http.put<void>(url, null));
      this.changed(); // uma busca feita no meio pode ter vindo sem a curtida
      this.preload();
    } catch (error) {
      show(liked);
      this.toast.error(this.errorMessage(error, t('Não foi possível curtir')));
    }
  }

  // before: os mais antigos que este comentário
  comments(id: number, before?: number) {
    return firstValueFrom(
      this.http.get<TemplateComment[]>(`${this.apiUrl}/${id}/comments`, {
        params: before === undefined ? {} : { before },
      }),
    );
  }

  addComment(id: number, text: string) {
    return firstValueFrom(
      this.http.post<TemplateComment>(`${this.apiUrl}/${id}/comments`, { text }),
    );
  }

  removeComment(id: number, commentId: number) {
    return firstValueFrom(this.http.delete<void>(`${this.apiUrl}/${id}/comments/${commentId}`));
  }

  // commentId null = denuncia o próprio template
  report(id: number, commentId: number | null, reason: ReportReason, details: string) {
    const target = commentId === null ? `${id}` : `${id}/comments/${commentId}`;
    return firstValueFrom(
      this.http.post<void>(`${this.apiUrl}/${target}/report`, { reason, details }),
    );
  }

  errorMessage(error: unknown, fallback: string) {
    if (error instanceof HttpErrorResponse && error.status === 429) {
      return t('Muitos pedidos seguidos. Espere um minuto e tente de novo');
    }
    return this.projects.apiMessage(error, fallback);
  }
}

// "Concluído" e as outras colunas de fábrica no idioma da página (ver project.ts)
const localCard = (card: TemplateCard): TemplateCard => ({
  ...card,
  columns: card.columns.map((c) => ({ ...c, name: localColumnName(c.name) ?? c.name })),
});

const localTemplate = ({ card, columns }: Template): Template => ({
  card: localCard(card),
  columns: columns.map((c) => (c.key === null ? c : localColumn({ ...c, key: c.key }))),
});

// se já tem um pedido igual a caminho, devolve ele em vez de fazer outro
function share<K, T>(loading: Map<K, Promise<T>>, key: K, start: () => Promise<T>) {
  const current = loading.get(key);
  if (current) return current;

  const request = start().finally(() => {
    if (loading.get(key) === request) loading.delete(key);
  });
  loading.set(key, request);
  return request;
}
