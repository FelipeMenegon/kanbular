import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Task } from '../../../../shared/models/task';
import { TaskService } from '../../../../shared/services/task.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { Taskdetail } from './taskdetail';

const TASK: Task = {
  id: 5,
  projectId: 1,
  title: 'Revisar',
  description: '',
  priority: 'low',
  status: 'todo',
  createdAt: new Date(2026, 11, 1),
  position: 0,
  assigneeId: null,
  labels: ['Bug'],
  checklist: [],
};

describe('Taskdetail', () => {
  let detail: Taskdetail;
  let fixture: ComponentFixture<Taskdetail>;
  const service = { closeModals: vi.fn(), saveTask: vi.fn(), deleteTask: vi.fn() };

  beforeEach(async () => {
    Object.values(service).forEach((mock) => mock.mockReset());
    HTMLDialogElement.prototype.showModal ??= () => undefined;
    TestBed.configureTestingModule({
      imports: [Taskdetail],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TaskService, useValue: service },
      ],
    });
    fixture = TestBed.createComponent(Taskdetail);
    detail = fixture.componentInstance;
    fixture.componentRef.setInput('task', TASK);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.match('/api/tasks/5/attachments').forEach((r) => r.flush([]));
    http.match('/api/tasks/5/comments').forEach((r) => r.flush([]));
    await fixture.whenStable();
  });

  it('fecha direto sem mudanças e pergunta quando há algo por salvar', () => {
    detail.close();
    expect(service.closeModals).toHaveBeenCalledTimes(1);

    detail.title.set('Outro');
    detail.close();
    expect(detail.asking()).toBe('discard');
    expect(service.closeModals).toHaveBeenCalledTimes(1);
  });

  it('salva só o que mudou', async () => {
    service.saveTask.mockResolvedValue(true);
    detail.assigneeId.set(3);
    detail.labels.set(['Bug', 'Site']);
    await detail.save();

    expect(service.saveTask).toHaveBeenCalledWith(TASK, {
      assigneeId: 3,
      labels: ['Bug', 'Site'],
    });
    expect(service.closeModals).toHaveBeenCalled();
  });

  it('mantém o texto na tela quando a API recusa', async () => {
    service.saveTask.mockImplementation(async () => {
      // enquanto viaja, o quadro já mostra a minha mudança; a recusa desfaz
      fixture.componentRef.setInput('task', { ...TASK, title: 'Escrevi muito' });
      fixture.detectChanges();
      fixture.componentRef.setInput('task', TASK);
      fixture.detectChanges();
      return false;
    });
    detail.title.set('Escrevi muito');
    await detail.save();

    expect(service.closeModals).not.toHaveBeenCalled();
    expect(detail.title()).toBe('Escrevi muito');
    expect(detail.isDirty()).toBe(true);
    expect(detail.conflicts().size).toBe(0);
  });

  it('a etiqueta ainda no campo entra ao salvar pelo teclado', async () => {
    service.saveTask.mockResolvedValue(true);
    document.body.append(fixture.nativeElement);
    const field = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'app-label-editor input',
    )!;
    field.focus();
    field.value = 'Site';
    field.dispatchEvent(new Event('input'));
    await detail.save();

    expect(service.saveTask).toHaveBeenCalledWith(TASK, { labels: ['Bug', 'Site'] });
  });

  it('acompanha a outra pessoa nos campos em que não mexi e avisa do conflito nos outros', () => {
    detail.title.set('Meu título');
    fixture.componentRef.setInput('task', {
      ...TASK,
      title: 'Título da Ana',
      priority: 'high',
    });
    fixture.detectChanges();

    expect(detail.priority()).toBe('high');
    expect(detail.title()).toBe('Meu título');
    expect(detail.conflictText()).toBe('o título');
  });

  it('a checklist vazia é só um botão, que abre já com o cursor no campo', async () => {
    const page = fixture.nativeElement as HTMLElement;
    document.body.append(page);
    expect(page.querySelector('app-checklist-editor')).toBeNull();

    const create = [...page.querySelectorAll('button')].find((b) => b.textContent!.includes('Criar checklist'))!;
    create.click();
    await fixture.whenStable();
    const field = page.querySelector('app-checklist-editor .ui-input');
    expect(field).not.toBeNull();
    expect(document.activeElement).toBe(field);

    // apagar o último item não tira o campo de baixo da pessoa
    detail.checklist.set([{ text: 'Um', done: false }]);
    await fixture.whenStable();
    page.querySelector<HTMLButtonElement>('app-checklist-editor li button')!.click();
    await fixture.whenStable();
    expect(detail.checklist()).toEqual([]);
    expect(page.querySelector('app-checklist-editor')).not.toBeNull();
  });

  it('muda a prioridade pela lista, e o rodapé só aparece com algo por salvar', async () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.detail-footer')).toBeNull();

    page.querySelector<HTMLButtonElement>('.priority-select button')!.click();
    await fixture.whenStable();
    page.querySelectorAll<HTMLElement>('.priority-select [role="option"]')[2].click();
    await fixture.whenStable();

    expect(detail.changes()).toEqual({ priority: 'high' });
    expect(page.querySelector('.detail-footer')?.textContent).toContain('Salvar');
  });

  it('diz por que a API recusou o anexo', () => {
    const toast = vi.spyOn(TestBed.inject(ToastService), 'error');
    const input = document.createElement('input');
    const file = new File(['texto'], 'foto.png');
    Object.defineProperty(input, 'files', { value: [file] });

    detail.onFileSelected(input);
    TestBed.inject(HttpTestingController)
      .expectOne({ method: 'POST', url: '/api/tasks/5/attachments' })
      .flush({ detail: 'O conteúdo deste arquivo não é .png.' }, { status: 400, statusText: 'Bad Request' });

    expect(toast).toHaveBeenCalledWith('"foto.png" não foi anexado. O conteúdo deste arquivo não é .png.');
    expect(detail.uploadingCount()).toBe(0);
  });

  it('volta pra tarefa quando não deu pra excluir', async () => {
    service.deleteTask.mockResolvedValue(false);
    detail.asking.set('delete');
    await detail.remove();
    expect(detail.asking()).toBeNull();
    expect(detail.deleting()).toBe(false);
  });
});
