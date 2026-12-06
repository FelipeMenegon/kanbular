import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Project, ProjectColor, ProjectStyle } from '../models/project';
import { ToastService } from './toast.service';

// projeto aberto no quadro: só a escolha fica no navegador, os projetos vêm da API
const ACTIVE_KEY = 'kanbular-active-project';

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
  private apiUrl = 'http://localhost:5057/api/projects';

  readonly projects = signal<Project[]>([]);

  // true depois da primeira resposta da API (mesmo com erro)
  readonly loaded = signal(false);

  private readonly activeId = signal<number | null>(this.loadActive());

  // mais recentes primeiro, como no Trello
  readonly sorted = computed(() =>
    [...this.projects()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
  );

  readonly favorites = computed(() => this.sorted().filter((p) => p.favorite));

  // sem escolha salva (ou se o projeto salvo foi apagado), abre o mais antigo
  readonly active = computed(
    () => this.projects().find((p) => p.id === this.activeId()) ?? this.sorted().at(-1) ?? null,
  );

  // só o id: favoritar o projeto aberto muda o objeto, mas não deve recarregar as tasks
  readonly activeProjectId = computed(() => this.active()?.id ?? null);

  // modal de "Novo projeto" aberto (o header também abre)
  readonly creating = signal(false);

  constructor() {
    this.load();
  }

  // GET /api/projects
  load() {
    this.http.get<Project[]>(this.apiUrl).subscribe({
      next: (projects) => {
        this.projects.set(projects);
        this.loaded.set(true);
        this.forgetLegacyProjects();
      },
      error: () => {
        this.loaded.set(true);
        this.toast.error('Não foi possível carregar os projetos');
      },
    });
  }

  openCreate() {
    this.creating.set(true);
  }

  closeCreate() {
    this.creating.set(false);
  }

  // POST /api/projects
  create(name: string, color: ProjectColor, style: ProjectStyle) {
    this.http.post<Project>(this.apiUrl, { name: name.trim(), color, style }).subscribe({
      next: (project) => {
        this.projects.update((projects) => [...projects, project]);
        this.toast.success('Projeto criado');
      },
      error: () => this.toast.error('Não foi possível criar o projeto'),
    });
  }

  // PUT /api/projects/{id}: muda na tela na hora e desfaz se a API recusar
  toggleFavorite(id: number) {
    const project = this.projects().find((p) => p.id === id);
    if (!project) return;

    const favorite = !project.favorite;
    this.replace({ ...project, favorite });

    const { name, color, style } = project;
    this.http.put<Project>(`${this.apiUrl}/${id}`, { name, color, style, favorite }).subscribe({
      error: () => {
        this.replace(project);
        this.toast.error('Não foi possível atualizar o projeto');
      },
    });
  }

  // DELETE /api/projects/{id}: a API apaga as tasks do projeto junto
  remove(id: number) {
    const before = this.projects();
    this.projects.update((projects) => projects.filter((p) => p.id !== id));
    if (this.activeId() === id) this.setActive(null);

    this.http.delete(`${this.apiUrl}/${id}`).subscribe({
      next: () => this.toast.success('Projeto excluído'),
      error: () => {
        this.projects.set(before);
        this.toast.error('Não foi possível excluir o projeto');
      },
    });
  }

  setActive(id: number | null) {
    this.activeId.set(id);
    try {
      if (id !== null) localStorage.setItem(ACTIVE_KEY, String(id));
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      // storage bloqueado: só não lembra o projeto aberto
    }
  }

  private replace(project: Project) {
    this.projects.update((projects) => projects.map((p) => (p.id === project.id ? project : p)));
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
