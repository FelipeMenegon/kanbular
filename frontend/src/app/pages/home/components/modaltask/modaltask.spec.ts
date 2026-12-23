import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TaskService } from '../../../../shared/services/task.service';
import { Modaltask } from './modaltask';

describe('Modaltask', () => {
  let modal: Modaltask;
  let fixture: ComponentFixture<Modaltask>;
  const closeModals = vi.fn();
  const createTask = vi.fn();

  beforeEach(async () => {
    closeModals.mockReset();
    createTask.mockReset();
    // o <dialog> do jsdom não abre de verdade
    HTMLDialogElement.prototype.showModal ??= () => undefined;
    await TestBed.configureTestingModule({
      imports: [Modaltask],
      providers: [{ provide: TaskService, useValue: { closeModals, createTask, newTaskColumn: () => null } }],
    }).compileComponents();

    fixture = TestBed.createComponent(Modaltask);
    modal = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('fecha direto quando nada foi escrito', () => {
    modal.close();
    expect(closeModals).toHaveBeenCalled();
  });

  it('pergunta antes de jogar fora o que foi escrito', async () => {
    modal.title.set('Comprar pão');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(closeModals).not.toHaveBeenCalled();
    expect(modal.asking()).toBe(true);

    modal.discardAndClose();
    expect(closeModals).toHaveBeenCalled();
  });

  it('continua aberta, com o texto, quando a API falha', async () => {
    createTask.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    modal.title.set(' Comprar pão ');

    await modal.submit();
    expect(createTask.mock.calls[0][0].title).toBe('Comprar pão');
    expect(closeModals).not.toHaveBeenCalled();
    expect(modal.title()).toBe(' Comprar pão ');

    await modal.submit();
    expect(closeModals).toHaveBeenCalled();
  });

  it('não cria duas vezes com dois cliques', async () => {
    createTask.mockResolvedValue(true);
    modal.title.set('Uma só');
    await Promise.all([modal.submit(), modal.submit()]);
    expect(createTask).toHaveBeenCalledTimes(1);
  });
});
