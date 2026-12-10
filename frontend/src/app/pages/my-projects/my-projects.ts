import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Project } from '../../shared/models/project';
import { ProjectService } from '../../shared/services/project.service';
import { ProjectCard } from './components/project-card/project-card';
import { NewProjectModal } from './components/new-project-modal/new-project-modal';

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

  open(project: Project) {
    this.projects.setActive(project.id);
    this.router.navigateByUrl('/');
  }
}
