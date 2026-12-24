import { DOCUMENT, Service, inject, signal } from '@angular/core';

// a mesma largura das regras de celular no CSS (@media (max-width: 768px))
const PHONE = '(max-width: 768px)';

// Diz se a tela é de celular, pro que muda de verdade nela e não só de aparência
// (as abas do quadro, os menus que viram painéis). Só aparência fica no CSS.
@Service()
export class ViewportService {
  private media = inject(DOCUMENT).defaultView?.matchMedia?.(PHONE);

  readonly phone = signal(!!this.media?.matches);

  constructor() {
    // girar o aparelho ou mudar o tamanho da janela
    this.media?.addEventListener?.('change', (event) => this.phone.set(event.matches));
  }
}
