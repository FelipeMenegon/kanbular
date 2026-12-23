import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../config/api.config';
import { debounceTime, firstValueFrom, merge } from 'rxjs';
import {
  BoardColumn,
  DEFAULT_COLUMN_NAMES,
  Project,
  ProjectColor,
  ProjectStyle,
} from '../models/project';
import { AuthService } from './auth.service';
import { RealtimeService } from './realtime.service';
import { ThemeService } from './theme.service';
import { ToastService } from './toast.service';

// projeto aberto no quadro: só a escolha fica no navegador, os projetos vêm da API
const ACTIVE_KEY = 'kanbular-active-project';

// histórico dos últimos projetos abertos (seção "Recentes" do menu)
const RECENT_KEY = 'kanbular-recent-projects';
const RECENT_LIMIT = 3;

// chave antiga, de quando os projetos ficavam só no localStorage
const LEGACY_PROJECTS_KEY = 'kanbular-projects';

// Projetos (quadros) da página "Meus Projetos". Cada projeto tem as próprias
// tasks: o TaskService carrega só as do projeto ativo.
@Injectable({
  providedIn: 'root',
})
export class ProjectService {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private theme = inject(ThemeService);
  private auth = inject(AuthService);
  private realtime = inject(RealtimeService);
  private apiUrl = `${API_URL}/projects`;

  // os projetos como vieram da API (é daqui que sai o que volta pra ela)
  private readonly saved = signal<Project[]>([]);

  // os projetos que a tela mostra: o principal não tem cor própria, ele
  // acompanha a cor de destaque escolhida em Configurações > Aparência
  readonly projects = computed(() => {
    const accent = this.theme.accent();
    return this.saved().map((p) => (p.isMain ? { ...p, color: accent } : p));
  });

  // true depois da primeira resposta da API (mesmo com erro)
  readonly loaded = signal(false);

  private readonly activeId = signal<number | null>(this.loadActive());

  // ids dos últimos projetos abertos, o mais novo primeiro
  private readonly recentIds = signal<number[]>(this.loadRecent());

  // os projetos do histórico (pula os que foram apagados)
  readonly recent = computed(() =>
    this.recentIds()
      .map((id) => this.projects().find((p) => p.id === id))
      .filter((p) => p !== undefined),
  );

  // o principal sempre primeiro; os outros, mais recentes primeiro, como no Trello
  readonly sorted = computed(() =>
    [...this.projects()].sort(
      (a, b) =>
        Number(b.isMain) - Number(a.isMain) || Date.parse(b.createdAt) - Date.parse(a.createdAt),
    ),
  );

  readonly favorites = computed(() => this.sorted().filter((p) => p.favorite));

  // com mais alguém dentro, seja eu o dono ou não
  readonly shared = computed(() => this.sorted().filter((p) => p.people.length > 1));

  // copiados de um template do Marketplace
  readonly fromTemplates = computed(() => this.sorted().filter((p) => p.fromTemplate));

  // o projeto principal (colunas fixas, só meu)
  readonly main = computed(() => this.projects().find((p) => p.isMain) ?? null);

  // sem escolha salva (ou se o projeto salvo foi apagado), abre o principal
  readonly active = computed(
    () =>
      this.projects().find((p) => p.id === this.activeId()) ??
      this.main() ??
      this.sorted().at(-1) ??
      null,
  );

  // só o id: favoritar o projeto aberto muda o objeto, mas não deve recarregar as tasks
  readonly activeProjectId = computed(() => this.active()?.id ?? null);

  // modal de "Novo projeto" aberto (o header também abre)
  readonly creating = signal(false);

  constructor() {
    // a API só entrega projetos com login: busca quando alguém entra e
    // esquece tudo quando sai (assim a tela de login não leva 401)
    effect(() => {
      const loggedIn = this.auth.loggedIn();

      untracked(() => {
        if (loggedIn) {
          this.load();
        } else {
          this.loadId++;
          this.saved.set([]);
          this.loaded.set(false);
        }
      });
    });

    // alguém mexeu num projeto meu (nome, pessoas, permissões). Avisos seguidos
    // viram uma busca só.
    merge(this.realtime.on('ProjectsChanged'), this.realtime.reconnected)
      .pipe(debounceTime(100))
      .subscribe(() => this.load());

    this.realtime.on('ProjectRemoved').subscribe((id) => this.onRemoved(id));
  }

  // só a busca mais recente vale: uma resposta atrasada não desfaz a nova
  private loadId = 0;

  // GET /api/projects
  async load(): Promise<void> {
    const id = ++this.loadId;
    try {
      const projects = await firstValueFrom(this.http.get<Project[]>(this.apiUrl));
      if (id !== this.loadId) return;
      this.saved.set(projects);
      this.forgetLegacyProjects();
    } catch {
      if (id !== this.loadId) return;
      // já tem a lista na tela: não incomoda (a próxima mudança busca de novo)
      if (!this.loaded()) this.toast.error('Não foi possível carregar os projetos');
    }
    this.loaded.set(true);
  }

  // perdi o acesso (me removeram ou excluíram o projeto). Se ele já não está na
  // lista, fui eu que saí ou excluí. Se sou o dono, excluí em outra aba.
  private onRemoved(id: number) {
    const project = this.saved().find((p) => p.id === id);
    if (!project) return;
    this.forget(id);
    if (project.role !== 'owner') this.toast.error(`Você não faz mais parte de ${project.name}`);
  }

  // tira o projeto da tela, sem falar com a API
  forget(id: number) {
    this.saved.update((projects) => projects.filter((p) => p.id !== id));
    if (this.activeId() === id) this.setActive(null);
    this.saveRecent(this.recentIds().filter((r) => r !== id));
  }

  openCreate() {
    this.creating.set(true);
  }

  closeCreate() {
    this.creating.set(false);
  }

  // POST /api/projects. Devolve se deu certo: se não, a janela continua aberta
  async create(name: string, color: ProjectColor, style: ProjectStyle): Promise<boolean> {
    const body = { name: name.trim(), color, style };
    try {
      const project = await firstValueFrom(this.http.post<Project>(this.apiUrl, body));
      this.replace(project);
      this.toast.success('Projeto criado');
      return true;
    } catch (error) {
      this.toast.error(this.apiMessage(error, 'Não foi possível criar o projeto'));
      return false;
    }
  }

  // PUT /api/projects/{id}: nome, cor e estilo (só o dono)
  async update(id: number, name: string, color: ProjectColor, style: ProjectStyle): Promise<boolean> {
    const favorite = this.saved().find((p) => p.id === id)?.favorite ?? false;
    const body = { name: name.trim(), color, style, favorite };
    try {
      this.replace(await firstValueFrom(this.http.put<Project>(`${this.apiUrl}/${id}`, body)));
      this.toast.success('Projeto atualizado');
      return true;
    } catch (error) {
      this.toast.error(this.apiMessage(error, 'Não foi possível salvar o projeto'));
      return false;
    }
  }

  // POST /api/projects/{id}/unlock: a cópia de um template travado volta a
  // aceitar tarefas e colunas novas. Não dá pra travar de novo.
  async unlock(id: number): Promise<boolean> {
    try {
      await firstValueFrom(this.http.post(`${this.apiUrl}/${id}/unlock`, {}));
      this.saved.update((projects) => projects.map((p) => (p.id === id ? { ...p, tasksLocked: false } : p)));
      this.toast.success('Projeto destravado');
      return true;
    } catch (error) {
      this.toast.error(this.apiMessage(error, 'Não foi possível destravar o projeto'));
      return false;
    }
  }

  // entra na lista ou toma o lugar da versão antiga
  private replace(project: Project) {
    this.saved.update((projects) =>
      projects.some((p) => p.id === project.id)
        ? projects.map((p) => (p.id === project.id ? project : p))
        : [...projects, project],
    );
  }

  // um projeto que acabou de nascer em outro lugar (usar um template): entra na
  // lista e vira o aberto
  open(project: Project) {
    this.saved.update((projects) => [...projects.filter((p) => p.id !== project.id), project]);
    this.setActive(project.id);
  }

  // PUT /api/projects/{id}/favorite: muda na tela na hora e desfaz se a API recusar
  toggleFavorite(id: number) {
    const project = this.saved().find((p) => p.id === id);
    if (!project) return;

    const favorite = !project.favorite;
    this.setFavorite(id, favorite);

    this.http.put<void>(`${this.apiUrl}/${id}/favorite`, { favorite }).subscribe({
      error: () => {
        this.setFavorite(id, !favorite);
        this.toast.error('Não foi possível atualizar o projeto');
      },
    });
  }

  // DELETE /api/projects/{id}: a API apaga as tasks do projeto junto
  remove(id: number) {
    // o principal não pode ser excluído, e só o dono exclui (a API também recusa)
    const project = this.saved().find((p) => p.id === id);
    if (!project || project.isMain || project.role !== 'owner') return;

    this.forget(id);

    this.http.delete(`${this.apiUrl}/${id}`).subscribe({
      next: () => this.toast.success('Projeto excluído'),
      error: () => {
        this.toast.error('Não foi possível excluir o projeto');
        this.load();
      },
    });
  }

  // ---------- colunas ----------

  // colunas de um projeto, da esquerda pra direita
  columnsOf(projectId: number): BoardColumn[] {
    return this.projects().find((p) => p.id === projectId)?.columns ?? [];
  }

  // nome da coluna de uma task (com as 4 padrão como reserva)
  columnName(projectId: number, key: string): string {
    return (
      this.columnsOf(projectId).find((c) => c.key === key)?.name ?? DEFAULT_COLUMN_NAMES[key] ?? key
    );
  }

  // o BoardService avisa quando as colunas do quadro mudam
  setColumns(projectId: number, columns: BoardColumn[]) {
    this.saved.update((projects) => projects.map((p) => (p.id === projectId ? { ...p, columns } : p)));
  }

  // a API manda o motivo no campo "detail" do erro
  // (ex.: { "detail": "Um projeto pode ter até 10 colunas." })
  apiMessage(error: unknown, fallback: string): string {
    const detail = (error as { error?: { detail?: unknown } })?.error?.detail;
    return typeof detail === 'string' && detail.length < 120 ? detail : fallback;
  }

  setActive(id: number | null) {
    this.activeId.set(id);
    try {
      if (id !== null) localStorage.setItem(ACTIVE_KEY, String(id));
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      // storage bloqueado: só não lembra o projeto aberto
    }

    // o aberto vai pro topo do histórico; passou do limite, o mais antigo sai
    if (id !== null) {
      const others = this.recentIds().filter((r) => r !== id);
      this.saveRecent([id, ...others].slice(0, RECENT_LIMIT));
    }
  }

  private saveRecent(ids: number[]) {
    this.recentIds.set(ids);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
    } catch {
      // storage bloqueado: o histórico vale só até recarregar a página
    }
  }

  private loadRecent(): number[] {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
      return Array.isArray(saved)
        ? saved.filter((id) => Number.isInteger(id) && id > 0).slice(0, RECENT_LIMIT)
        : [];
    } catch {
      return [];
    }
  }

  private setFavorite(id: number, favorite: boolean) {
    this.saved.update((projects) => projects.map((p) => (p.id === id ? { ...p, favorite } : p)));
  }

  private loadActive(): number | null {
    try {
      const saved = Number(localStorage.getItem(ACTIVE_KEY));
      return Number.isInteger(saved) && saved > 0 ? saved : null;
    } catch {
      return null;
    }
  }

  private forgetLegacyProjects() {
    try {
      localStorage.removeItem(LEGACY_PROJECTS_KEY);
    } catch {
      // nada a limpar
    }
  }
}
