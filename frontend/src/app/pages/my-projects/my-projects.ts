import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Project } from '../../shared/models/project';
import { ProjectService } from '../../shared/services/project.service';
import { ProjectCard } from './components/project-card/project-card';
import { NewProjectModal } from './components/new-project-modal/new-project-modal';

// quantos projetos "Todos os projetos" mostra de início e a cada "Mostrar mais".
// 11 cards + o "Criar novo projeto" fecham 3 linhas de 4 na tela larga.
const PAGE_SIZE = 11;

// Página "Meus Projetos": a lista de quadros, no estilo da tela inicial do Trello.
@Component({
  imports: [ProjectCard, NewProjectModal],
  selector: 'app-my-projects',
  styleUrl: './my-projects.scss',
  templateUrl: './my-projects.html',
})
export class MyProjects {
  private router = inject(Router);
  readonly projects = inject(ProjectService);

  // só os primeiros projetos vão pra tela: com muitos quadros a página não pesa
  private readonly limit = signal(PAGE_SIZE);
  readonly visible = computed(() => this.projects.sorted().slice(0, this.limit()));
  readonly hidden = computed(() => this.projects.sorted().length - this.visible().length);

  showMore() {
    this.limit.update((n) => n + PAGE_SIZE);
  }

  open(project: Project) {
    this.projects.setActive(project.id);
    this.router.navigateByUrl('/');
  }
}
