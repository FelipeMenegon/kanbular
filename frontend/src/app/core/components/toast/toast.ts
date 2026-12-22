import { Component, computed, inject } from '@angular/core';
import { ToastService } from '../../../shared/services/toast.service';

@Component({
  selector: 'app-toast',
  templateUrl: './toast.html',
  styleUrl: './toast.scss',
})
export class ToastContainer {
  toastService = inject(ToastService);

  readonly shown = computed(() => {
    const toast = this.toastService.toast();
    return toast ? [toast] : [];
  });

  readonly icons = {
    success: 'check_circle',
    error: 'error',
  };
}
