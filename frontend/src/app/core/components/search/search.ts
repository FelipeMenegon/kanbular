import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, map, of, startWith, switchMap, timer } from 'rxjs';
import { TaskService } from '../../../shared/services/task.service';
import { ShortcutService } from '../../../shared/services/shortcut.service';
import { ProjectService } from '../../../shared/services/project.service';
import { Task } from '../../../shared/models/task';
import { Project } from '../../../shared/models/project';
import { highlight, matchesProject } from '../../../shared/utils/search';
import { plainDescription } from '../../../shared/utils/description';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';

const MAX_RESULTS = 6;
const MAX_PROJECTS = 3;

// espera a pessoa parar de digitar antes de perguntar pro servidor
const SEARCH_DELAY_MS = 250;

// o que o servidor achou em todos os projetos
interface Found {
  state: 'searching' | 'done' | 'failed';
  tasks: Task[];
  total: number;
}

const NOTHING: Found = { state: 'done', tasks: [], total: 0 };

@Component({
  selector: 'app-search',
  imports: [TranslatePipe],
  styleUrl: './search.scss',
  templateUrl: './search.html',
  host: {
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
  },
})
export class Search {
  private taskService = inject(TaskService);
  // também dá o nome e a cor da coluna de cada resultado
  protected projectService = inject(ProjectService);
  private router = inject(Router);
  private shortcuts = inject(ShortcutService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private input = viewChild.required<ElementRef<HTMLInputElement>>('input');

  // na página "Meus Projetos" a busca olha as tarefas de todos os projetos
  readonly allProjects = input(false);

  readonly query = this.taskService.searchQuery;

  // dropdown de resultados aberto
  readonly open = signal(false);

  // no mobile o campo fica recolhido num botão e expande por cima do header
  readonly expanded = signal(false);

  readonly activeIndex = signal(-1);

  private readonly projectsById = computed(
    () => new Map<number, Project>(this.projectService.projects().map((p) => [p.id, p])),
  );

  // em "Meus Projetos" quem procura é o servidor; no quadro, as tarefas já estão aqui
  private readonly found = signal<Found>(NOTHING);
  readonly state = computed(() => (this.allProjects() ? this.found().state : 'done'));

  private readonly matches = computed(() =>
    this.allProjects() ? this.found().tasks : this.taskService.filteredTasks(),
  );

  readonly total = computed(() => (this.allProjects() ? this.found().total : this.matches().length));

  // projetos cujo nome bate com a busca: aparecem antes das tarefas
  private readonly projectMatches = computed(() => {
    const query = this.query();
    if (!query.trim()) return [];
    return this.projectService.sorted().filter((project) => matchesProject(project, query));
  });

  readonly projectTotal = computed(() => this.projectMatches().length);

  readonly projectResults = computed(() => {
    const query = this.query();
    return this.projectMatches()
      .slice(0, MAX_PROJECTS)
      .map((project) => ({ project, name: highlight(project.name, query) }));
  });

  // as setas navegam numa lista só: primeiro os projetos, depois as tarefas
  private readonly optionCount = computed(
    () => this.projectResults().length + this.results().length,
  );

  readonly activeOptionId = computed(() => {
    const i = this.activeIndex();
    const projects = this.projectResults();
    if (i < 0) return null;
    if (i < projects.length) return 'search-project-' + projects[i].project.id;
    const result = this.results()[i - projects.length];
    return result ? 'search-option-' + result.task.id : null;
  });

  readonly results = computed(() => {
    const query = this.query();
    const projects = this.projectsById();
    const showProject = this.allProjects();
    return this.matches()
      .slice(0, MAX_RESULTS)
      .map((task) => ({
        task,
        project: showProject ? (projects.get(task.projectId) ?? null) : null,
        title: highlight(task.title, query),
        description: highlight(plainDescription(task.description), query, 70),
      }));
  });

  constructor() {
    // switchMap: digitou de novo, a busca anterior é cancelada
    toObservable(computed(() => (this.allProjects() ? this.query().trim() : '')))
      .pipe(
        switchMap((query) => {
          if (!query) return of(NOTHING);
          return timer(SEARCH_DELAY_MS).pipe(
            switchMap(() => this.taskService.searchEverywhere(query)),
            map((result): Found => ({ state: 'done', ...result })),
            catchError(() => of<Found>({ ...NOTHING, state: 'failed' })),
            startWith<Found>({ ...NOTHING, state: 'searching' }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((found) => this.found.set(found));

    // atalho B (de Buscar) foca a busca de qualquer lugar da página
    this.shortcuts.focusSearch.pipe(takeUntilDestroyed()).subscribe(() => this.focus());
  }

  onFocus() {
    this.open.set(true);
  }

  readonly showDropdown = computed(() => this.open() && this.taskService.isSearching());

  onInput(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
    this.activeIndex.set(-1);
    this.open.set(true);
  }

  onKeydown(event: KeyboardEvent) {
    const count = this.optionCount();

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.open.set(true);
        if (count) this.activeIndex.update((i) => (i + 1) % count);
        break;

      case 'ArrowUp':
        event.preventDefault();
        if (count) this.activeIndex.update((i) => (i <= 0 ? count - 1 : i - 1));
        break;

      case 'Enter': {
        event.preventDefault();
        // Enter sem item selecionado abre o primeiro resultado
        this.selectAt(Math.max(this.activeIndex(), 0));
        break;
      }

      case 'Escape':
        event.preventDefault();
        if (this.open() && this.query()) {
          this.open.set(false);
        } else if (this.query()) {
          this.clear();
        } else {
          this.collapse();
        }
        break;
    }
  }

  onDocumentPointerDown(event: PointerEvent) {
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
      if (!this.query()) this.expanded.set(false);
    }
  }

  focus() {
    this.expanded.set(true);
    // espera o campo aparecer (mobile) antes de focar
    setTimeout(() => {
      this.input().nativeElement.focus();
      this.input().nativeElement.select();
    });
  }

  collapse() {
    this.open.set(false);
    this.expanded.set(false);
    this.input().nativeElement.blur();
  }

  clear() {
    this.taskService.clearSearch();
    this.activeIndex.set(-1);
    this.input().nativeElement.focus();
  }

  private selectAt(index: number) {
    const projects = this.projectResults();
    if (index < projects.length) {
      this.selectProject(projects[index].project);
      return;
    }
    const result = this.results()[index - projects.length];
    if (result) this.select(result.task);
  }

  selectProject(project: Project) {
    this.open.set(false);
    this.activeIndex.set(-1);
    this.input().nativeElement.blur();

    this.projectService.setActive(project.id);
    if (this.router.url !== '/') this.router.navigateByUrl('/');
  }

  select(task: Task) {
    this.open.set(false);
    this.activeIndex.set(-1);
    this.input().nativeElement.blur();

    if (this.allProjects()) {
      // troca pro projeto da task; o modal abre quando o quadro dela carregar
      this.taskService.openTaskInProject(task);
    } else {
      this.taskService.openEditModal(task);
    }

    // o modal de detalhes mora no quadro: de outra página, volta pro quadro
    if (this.router.url !== '/') this.router.navigateByUrl('/');
  }
}
