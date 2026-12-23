import { Directive, ElementRef, inject, output } from '@angular/core';

// Clique no fundo escuro de uma janela. Só conta se ele COMEÇOU e terminou no
// fundo: selecionar um texto e soltar o mouse do lado de fora não fecha nada.
//
// São métodos, e não uma conta escrita direto no HTML, porque lá um evento que
// resulta em "false" é cancelado pelo Angular: nenhum botão de dentro da janela
// funcionaria.
@Directive({
  selector: '[backgroundClick]',
  host: {
    '(mousedown)': 'press($event)',
    '(click)': 'release($event)',
  },
})
export class BackgroundClick {
  private element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private pressed = false;

  readonly backgroundClick = output<void>();

  protected press(event: Event): void {
    this.pressed = event.target === this.element;
  }

  protected release(event: Event): void {
    if (this.pressed && event.target === this.element) this.backgroundClick.emit();
    this.pressed = false;
  }
}
