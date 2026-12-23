import { TestBed } from '@angular/core/testing';
import { NavigationError } from '@angular/router';
import { StaleTabService } from './stale-tab.service';
import { ToastService } from './toast.service';

const failure = (message: string) =>
  new NavigationError(1, '/settings/account', new TypeError(message));
const MISSING = failure('Failed to fetch dynamically imported module: /chunk-AAAA.js');

describe('StaleTabService', () => {
  let service: StaleTabService;
  let opened: string[];
  const fetchMock = vi.fn();
  const message = () => TestBed.inject(ToastService).toast()?.message;

  beforeEach(() => {
    sessionStorage.clear();
    fetchMock.mockReset().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    opened = [];
    service = TestBed.inject(StaleTabService);
    vi.spyOn(service as unknown as { open(url: string): void }, 'open').mockImplementation((url) => {
      opened.push(url);
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('opens the page from the server when the old file is gone, but only once', async () => {
    await service.recover(MISSING);
    expect(opened).toEqual(['/settings/account']);
    expect(message()).toBeUndefined();

    await service.recover(MISSING);
    expect(opened).toHaveLength(1);
    expect(message()).toContain('Não foi possível abrir a página');
  });

  it('keeps the screen and warns when the internet is down', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await service.recover(MISSING);

    expect(opened).toEqual([]);
    expect(message()).toContain('Não foi possível abrir a página');
  });

  it('leaves other navigation errors alone', async () => {
    await service.recover(failure('x is not a function'));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(message()).toBeUndefined();
  });
});
