import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { BoardService } from './shared/services/board.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('mostra o cabeçalho e o menu em volta da página', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('app-header')).not.toBeNull();
    expect(page.querySelector('app-menu-bar')).not.toBeNull();
  });

  it('o loader do quadro não cobre o Marketplace', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: '**', children: [] }])],
    });
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    TestBed.inject(BoardService).isLoading.set(true);
    const loader = async (url: string) => {
      await router.navigateByUrl(url);
      await fixture.whenStable();
      return (fixture.nativeElement as HTMLElement).querySelector('app-board-loader:not(.leaving)');
    };

    expect(await loader('/marketplace')).toBeNull();
    expect(await loader('/marketplace/7?sort=likes')).toBeNull();
    expect(await loader('/')).not.toBeNull(); // o quadro ainda não chegou
  });

  it('o loader dispensado no Marketplace não volta nas outras páginas', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: '**', children: [] }])],
    });
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const { isLoading } = TestBed.inject(BoardService);
    const loader = async (url: string) => {
      await router.navigateByUrl(url);
      await fixture.whenStable();
      return (fixture.nativeElement as HTMLElement).querySelector('app-board-loader:not(.leaving)');
    };

    isLoading.set(true);
    expect(await loader('/my-projects')).not.toBeNull();
    expect(await loader('/marketplace')).toBeNull();
    expect(await loader('/my-projects')).toBeNull();
    expect(await loader('/statistics')).toBeNull();

    // outro quadro começou a carregar: o loader vale de novo
    isLoading.set(false);
    await fixture.whenStable();
    isLoading.set(true);
    expect(await loader('/my-projects')).not.toBeNull();
  });

  it('login ocupa a tela toda, sem cabeçalho nem menu', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: 'login', children: [] }])],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/login');
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('app-header')).toBeNull();
    expect(page.querySelector('app-menu-bar')).toBeNull();
  });
});
