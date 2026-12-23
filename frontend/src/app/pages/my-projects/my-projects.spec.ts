import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Project } from '../../shared/models/project';
import { ProjectService } from '../../shared/services/project.service';
import { MyProjects } from './my-projects';

const project = (id: number, name: string, fromTemplate = false) =>
  ({ id, name, fromTemplate, color: 'teal', style: 'solid', columns: [], people: [] }) as unknown as Project;

async function sections(list: Project[]) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const projects = TestBed.inject(ProjectService);
  Object.assign(projects, {
    projects: signal(list),
    sorted: signal(list),
    favorites: signal(list.slice(0, 1)),
    fromTemplates: signal(list.filter((p) => p.fromTemplate)),
  });

  const fixture = TestBed.createComponent(MyProjects);
  await fixture.whenStable();
  const element: HTMLElement = fixture.nativeElement;
  return [...element.querySelectorAll('.group')].map((group) => [
    group.querySelector('h2')!.lastChild!.textContent!.trim(),
    group.querySelectorAll('app-project-card').length,
  ]);
}

describe('MyProjects', () => {
  it('shows the boards made from templates between the favorites and all projects', async () => {
    expect(await sections([project(1, 'Do zero'), project(2, 'Copiado', true)])).toEqual([
      ['Favoritos', 1],
      ['Marketplace', 1],
      ['Todos os projetos', 2],
    ]);
  });

  it('hides the Marketplace section when there is nothing in it', async () => {
    expect(await sections([project(1, 'Do zero')])).toEqual([
      ['Favoritos', 1],
      ['Todos os projetos', 1],
    ]);
  });
});
