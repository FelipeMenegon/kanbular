import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Project } from '../../shared/models/project';
import { ProjectService } from '../../shared/services/project.service';
import { StatisticsService, StatsTask } from '../../shared/services/statistics.service';
import { TaskService } from '../../shared/services/task.service';
import { Statistics } from './statistics';

const MAIN = { id: 1, name: 'Principal', isMain: true } as Project;
const OTHER = { id: 2, name: 'Site', isMain: false } as Project;

describe('Statistics', () => {
  let fixture: ComponentFixture<Statistics>;
  let element: HTMLElement;
  const main = signal<Project | null>(null);
  const projects = { main, active: signal(OTHER), activeProjectId: signal(OTHER.id), setActive: vi.fn() };
  const api = {
    tasks: signal<StatsTask[]>([]),
    events: signal([]),
    loading: signal(false),
    loaded: signal(true),
    load: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    main.set(null);
    api.loading.set(false);
    api.loaded.set(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: ProjectService, useValue: projects },
        { provide: StatisticsService, useValue: api },
        { provide: TaskService, useValue: {} },
      ],
    });
    fixture = TestBed.createComponent(Statistics);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('busca só o projeto principal, mesmo com outro aberto no quadro', async () => {
    expect(api.load).not.toHaveBeenCalled(); // os projetos ainda não chegaram

    main.set(MAIN);
    await fixture.whenStable();
    main.set({ ...MAIN, color: 'teal' }); // trocar a cor não busca de novo
    await fixture.whenStable();

    expect(api.load.mock.calls).toEqual([[MAIN.id]]);
  });

  it('diz que é só do projeto principal e não deixa escolher outro', async () => {
    main.set(MAIN);
    await fixture.whenStable();

    expect(element.querySelector('h1')!.textContent).toBe('Estatísticas do projeto principal');
    expect(element.querySelector('.page-heading p')!.textContent).toMatch(
      /^Principal · desde .+ · os outros projetos não entram aqui$/,
    );
    expect(element.querySelector('select')).toBeNull();

    element.querySelector<HTMLButtonElement>('.demo-toggle')!.click();
    await fixture.whenStable();
    expect(element.querySelector('.kpis')).not.toBeNull();
    expect(element.querySelector('select')).toBeNull();
  });

  it('só mostra os números depois da primeira resposta, e não pisca nas próximas', async () => {
    main.set(MAIN);
    api.tasks.set([
      { id: 1, projectId: 1, title: 'A', priority: 'low', status: 'todo', createdAt: new Date() },
    ]);
    api.loaded.set(false);
    api.loading.set(true);
    await fixture.whenStable();
    expect(element.querySelector('.content')).toBeNull();
    expect(element.querySelector('.waiting')).not.toBeNull();

    api.loaded.set(true); // já viu uma vez; "loading" segue ligado, como numa nova visita
    await fixture.whenStable();
    expect(element.querySelector('.content')!.className).toBe('content');
    expect(element.querySelector('.waiting')).toBeNull();
    api.tasks.set([]);
  });

  it('sem tarefas, o botão leva pro projeto principal', async () => {
    main.set(MAIN);
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('.empty-page button')!.click();

    expect(projects.setActive).toHaveBeenCalledWith(MAIN.id);
  });
});
