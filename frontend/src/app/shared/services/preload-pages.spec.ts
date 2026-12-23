import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { routes } from '../../app.routes';
import { PreloadPages } from './preload-pages';

describe('PreloadPages', () => {
  it('downloads the menu pages later, and never the admin panel', () => {
    vi.useFakeTimers();
    const pages = TestBed.inject(PreloadPages);
    const loaded: (string | undefined)[] = [];
    for (const route of routes) {
      pages.preload(route, () => of(loaded.push(route.path))).subscribe();
    }
    expect(loaded).toEqual([]); // primeiro a página aberta

    vi.advanceTimersByTime(2000);
    expect(loaded).toEqual(expect.arrayContaining(['', 'my-projects', 'marketplace']));
    expect(loaded).not.toContain(':panel');
    vi.useRealTimers();
  });
});
