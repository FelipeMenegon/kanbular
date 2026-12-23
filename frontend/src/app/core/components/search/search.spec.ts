import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TaskService } from '../../../shared/services/task.service';
import { Search } from './search';

describe('Search em Meus Projetos', () => {
  let http: HttpTestingController;
  let search: Search;
  let type: (text: string) => void;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      imports: [Search],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Search);
    fixture.componentRef.setInput('allProjects', true);
    search = fixture.componentInstance;
    fixture.detectChanges();
    type = (text) => {
      TestBed.inject(TaskService).searchQuery.set(text);
      fixture.detectChanges();
    };
  });

  afterEach(() => vi.useRealTimers());

  const requests = () => http.match((request) => request.url.includes('search'));

  it('pergunta pro servidor uma vez só, quando a pessoa para de digitar', () => {
    type('re');
    vi.advanceTimersByTime(100);
    type('rev');
    expect(search.state()).toBe('searching');
    vi.advanceTimersByTime(300);

    const [request, ...others] = requests();
    expect(others).toEqual([]);
    expect(request.request.params.get('q')).toBe('rev');

    request.flush({ total: 12, tasks: [] });
    expect(search.state()).toBe('done');
    expect(search.total()).toBe(12);
  });

  it('avisa quando a busca falha, e volta a funcionar na próxima', () => {
    type('rev');
    vi.advanceTimersByTime(300);
    requests()[0].flush(null, { status: 500, statusText: 'erro' });
    expect(search.state()).toBe('failed');

    type('revi');
    vi.advanceTimersByTime(300);
    requests()[0].flush({ total: 0, tasks: [] });
    expect(search.state()).toBe('done');
  });

  it('campo vazio não pergunta nada', () => {
    type('  ');
    vi.advanceTimersByTime(300);
    expect(requests()).toEqual([]);
  });
});
