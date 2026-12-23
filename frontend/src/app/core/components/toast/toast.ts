import { Component, ElementRef, computed, inject } from '@angular/core';
import { ToastService } from '../../../shared/services/toast.service';

@Component({
  selector: 'app-toast',
  templateUrl: './toast.html',
  styleUrl: './toast.scss',
  host: { '(document:selectionchange)': 'updateHold()' },
})
export class ToastContainer {
  toastService = inject(ToastService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private hoveredId: number | null = null;

  readonly shown = computed(() => {
    const toast = this.toastService.toast();
    return toast ? [toast] : [];
  });

  readonly icons = {
    success: 'check_circle',
    error: 'error',
  };

  protected hover(id: number | null) {
    this.hoveredId = id;
    this.updateHold();
  }

  // o erro não some com o mouse em cima nem com o texto selecionado: dá tempo de copiar
  protected updateHold() {
    const toast = this.toastService.toast();
    if (!toast) return;

    if (this.hoveredId === toast.id || this.isSelecting()) this.toastService.hold();
    else this.toastService.release();
  }

  private isSelecting() {
    const selection = getSelection();
    return (
      !!selection &&
      !selection.isCollapsed &&
      this.host.nativeElement.contains(selection.anchorNode)
    );
  }
}
