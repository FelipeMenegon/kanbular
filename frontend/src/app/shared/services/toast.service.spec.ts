import { TestBed } from '@angular/core/testing';
import { TOAST_DURATION, ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(ToastService);
  });
  afterEach(() => vi.useRealTimers());

  it('shows one at a time: the new one takes the place of the old', () => {
    service.success('Projeto criado');
    service.error('Não foi possível excluir o projeto');

    expect(service.toast()).toMatchObject({ type: 'error', message: 'Não foi possível excluir o projeto' });

    // o tempo do primeiro não fecha o segundo
    vi.advanceTimersByTime(TOAST_DURATION - 1);
    expect(service.toast()?.leaving).toBe(false);
  });

  it('only restarts the time when the same message comes again', () => {
    service.success('Código copiado.');
    const { id } = service.toast()!;

    vi.advanceTimersByTime(TOAST_DURATION - 100);
    service.success('Código copiado.');
    vi.advanceTimersByTime(TOAST_DURATION - 100);
    expect(service.toast()).toMatchObject({ id, repeats: 1, leaving: false });

    vi.advanceTimersByTime(1000);
    expect(service.toast()).toBeNull();
  });

  it('a message that arrives while another leaves is not removed with it', () => {
    service.success('Projeto criado');
    service.dismiss();
    service.success('Projeto excluído');
    vi.advanceTimersByTime(1000);

    expect(service.toast()?.message).toBe('Projeto excluído');
  });
});
