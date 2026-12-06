import { Injectable, computed, signal } from '@angular/core';
import { Project, ProjectColor, ProjectStyle } from '../models/project';

const STORAGE_KEY = 'kanbular-projects';
const ACTIVE_KEY = 'kanbular-active-project';

// Lista de projetos (quadros) da página "Meus Projetos". Por enquanto fica só
// no localStorage: a API ainda não conhece projetos e as tarefas não são
// separadas por projeto.
@Injectable({
  providedIn: 'root',
})
export class ProjectService {
  readonly projects = signal<Project[]>(this.load());

  readonly activeId = signal<string | null>(this.loadActive());

  readonly active = computed(
    () => this.projects().find((p) => p.id === this.activeId()) ?? this.projects()[0] ?? null,
  );

  // mais recentes primeiro, como no Trello
  readonly sorted = computed(() =>
    [...this.projects()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );

  readonly favorites = computed(() => this.sorted().filter((p) => p.favorite));

  // modal de "Novo projeto" aberto (o header também abre)
  readonly creating = signal(false);

  openCreate() {
    this.creating.set(true);
  }

  closeCreate() {
    this.creating.set(false);
  }

  create(name: string, color: ProjectColor, style: ProjectStyle): Project {
    const project: Project = {
      id: this.newId(),
      name: name.trim(),
      color,
      style,
      favorite: false,
      createdAt: new Date().toISOString(),
    };

    this.projects.update((projects) => [...projects, project]);
    this.save();
    return project;
  }

  toggleFavorite(id: string) {
    this.projects.update((projects) =>
      projects.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p)),
    );
    this.save();
  }

  remove(id: string) {
    this.projects.update((projects) => projects.filter((p) => p.id !== id));
    if (this.activeId() === id) this.setActive(null);
    this.save();
  }

  setActive(id: string | null) {
    this.activeId.set(id);
    try {
      if (id) localStorage.setItem(ACTIVE_KEY, id);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      // storage bloqueado: só não lembra o projeto aberto
    }
  }

  private save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.projects()));
    } catch {
      // storage bloqueado: os projetos duram só até recarregar a página
    }
  }

  private load(): Project[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      // projetos salvos antes de existir o estilo ficam com o degradê
      if (saved) {
        return (JSON.parse(saved) as Project[]).map((p) => ({ ...p, style: p.style ?? 'gradient' }));
      }
    } catch {
      // JSON inválido ou storage bloqueado: começa do projeto padrão
    }

    // primeiro acesso: o quadro que já existe vira o primeiro projeto
    return [
      {
        id: 'area-central',
        name: 'Área Central',
        color: 'purple',
        style: 'gradient',
        favorite: true,
        createdAt: new Date().toISOString(),
      },
    ];
  }

  private loadActive(): string | null {
    try {
      return localStorage.getItem(ACTIVE_KEY);
    } catch {
      return null;
    }
  }

  private newId(): string {
    return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
}
