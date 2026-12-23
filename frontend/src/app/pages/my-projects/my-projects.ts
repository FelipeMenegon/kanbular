import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Project } from '../../shared/models/project';
import { ProjectService } from '../../shared/services/project.service';
import { ProjectCard } from './components/project-card/project-card';
import { NewProjectModal } from './components/new-project-modal/new-project-modal';
import { ProjectMembersModal } from './components/project-members-modal/project-members-modal';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';
import { t } from '../../shared/i18n/translate';

// Página "Meus Projetos": a lista de quadros, no estilo da tela inicial do Trello.
@Component({
  imports: [ProjectCard, NewProjectModal, ProjectMembersModal, TranslatePipe],
  selector: 'app-my-projects',
  styleUrl: './my-projects.scss',
  templateUrl: './my-projects.html',
})
export class MyProjects {
  private router = inject(Router);
  readonly projects = inject(ProjectService);

  // menos "Todos", cada seção só aparece quando tem algum projeto
  readonly sections = computed(() => [
    ...[
      { id: 'favorites', title: t('Favoritos'), icon: 'star', projects: this.projects.favorites() },
      {
        id: 'marketplace',
        title: t('Marketplace'),
        icon: 'storefront',
        projects: this.projects.fromTemplates(),
      },
      { id: 'shared', title: t('Compartilhados'), icon: 'group', projects: this.projects.shared() },
    ].filter((section) => section.projects.length),
    { id: 'all', title: t('Todos os projetos'), icon: 'view_kanban', projects: this.projects.sorted() },
  ]);

  // projeto com a janela de colaboradores aberta
  private readonly membersOf = signal<number | null>(null);
  readonly membersProject = computed(
    () => this.projects.projects().find((p) => p.id === this.membersOf()) ?? null,
  );

  showMembers(project: Project | null) {
    this.membersOf.set(project?.id ?? null);
  }

  // projeto com a janela de editar aberta
  private readonly editedId = signal<number | null>(null);
  readonly editedProject = computed(
    () => this.projects.projects().find((p) => p.id === this.editedId()) ?? null,
  );

  edit(project: Project | null) {
    this.editedId.set(project?.id ?? null);
  }

  open(project: Project) {
    this.projects.setActive(project.id);
    this.router.navigateByUrl('/');
  }
}
