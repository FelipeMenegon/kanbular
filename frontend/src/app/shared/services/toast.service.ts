import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error';

export interface Toast {
  id: number;
  type: ToastType;
  message: string;
  repeats: number; // quantas vezes o mesmo aviso voltou: recomeça a barrinha do tempo
  held: boolean; // parado na tela enquanto a pessoa copia o erro
  leaving: boolean;
}

export const TOAST_DURATION = 3500;
const LEAVE_ANIMATION = 200;

// Avisos no canto da tela, um por vez: o novo toma o lugar do que estava lá, e
// repetir o mesmo só recomeça o tempo. Assim cliques seguidos não empilham nada.
@Injectable({
  providedIn: 'root',
})
export class ToastService {
  readonly toast = signal<Toast | null>(null);

  private nextId = 0;
  private timer?: ReturnType<typeof setTimeout>;

  success(message: string) {
    this.show('success', message);
  }

  error(message: string) {
    this.show('error', message);
  }

  dismiss() {
    clearTimeout(this.timer);

    // marca como saindo pra animação rodar, depois remove
    this.toast.update((toast) => toast && { ...toast, leaving: true });
    this.timer = setTimeout(() => this.toast.set(null), LEAVE_ANIMATION);
  }

  // só os erros esperam: são eles que vão pro suporte
  hold() {
    const toast = this.toast();
    if (toast?.type !== 'error' || toast.held || toast.leaving) return;

    clearTimeout(this.timer);
    this.toast.set({ ...toast, held: true });
  }

  // o tempo recomeça do zero, e a barrinha junto
  release() {
    const toast = this.toast();
    if (!toast?.held || toast.leaving) return;

    this.toast.set({ ...toast, held: false, repeats: toast.repeats + 1 });
    this.timer = setTimeout(() => this.dismiss(), TOAST_DURATION);
  }

  private show(type: ToastType, message: string) {
    clearTimeout(this.timer);

    const now = this.toast();
    const same = now && !now.leaving && now.type === type && now.message === message;
    this.toast.set(
      same
        ? { ...now, repeats: now.repeats + 1 }
        : { id: this.nextId++, type, message, repeats: 0, held: false, leaving: false },
    );
    if (same && now.held) return; // quem está copiando continua sem pressa
    this.timer = setTimeout(() => this.dismiss(), TOAST_DURATION);
  }
}
