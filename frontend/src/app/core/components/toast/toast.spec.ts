import { TestBed } from '@angular/core/testing';
import { ToastService } from '../../../shared/services/toast.service';
import { ToastContainer } from './toast';

describe('ToastContainer', () => {
  afterEach(() => getSelection()?.removeAllRanges());

  it('keeps an error on screen while the mouse is over it or its text is selected', async () => {
    const service = TestBed.inject(ToastService);
    const fixture = TestBed.createComponent(ToastContainer);
    document.body.append(fixture.nativeElement);
    service.error('Não foi possível excluir o projeto');
    await fixture.whenStable();

    const toast: HTMLElement = fixture.nativeElement.querySelector('.toast');
    toast.dispatchEvent(new Event('pointerenter'));
    expect(service.toast()?.held).toBe(true);

    getSelection()!.selectAllChildren(toast.querySelector('.toast-message')!);
    toast.dispatchEvent(new Event('pointerleave'));
    expect(service.toast()?.held).toBe(true);

    getSelection()!.removeAllRanges();
    document.dispatchEvent(new Event('selectionchange'));
    expect(service.toast()?.held).toBe(false);
  });
});
