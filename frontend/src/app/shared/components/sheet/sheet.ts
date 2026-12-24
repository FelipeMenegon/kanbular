import { AfterViewInit, Component, ElementRef, input, output, viewChild } from '@angular/core';

// quanto puxar pra baixo pra fechar: a distância, ou menos que isso num puxão rápido
const CLOSE_DISTANCE = 90;
const CLOSE_SPEED = 0.5; // px por milissegundo

// Painel que sobe do rodapé, o "menu" do celular: fica perto do polegar e tem
// espaço pra opções grandes. Fecha no toque fora, puxando pra baixo ou no Esc.
// O <dialog> do navegador já prende o foco e fica por cima de tudo.
//
// O conteúdo vem de quem usa; as opções têm a classe global .ui-option.
@Component({
  selector: 'app-sheet',
  template: `
    <dialog
      #dialog
      aria-labelledby="sheet-title"
      (cancel)="$event.preventDefault(); closed.emit()"
      (click)="onClick($event)"
    >
      <div
        class="top"
        (pointerdown)="grab($event)"
        (pointermove)="pull($event)"
        (pointerup)="release($event)"
        (pointercancel)="release($event)"
      >
        <span class="handle" aria-hidden="true"></span>
        <h2 id="sheet-title">{{ heading() }}</h2>
        @if (subtitle()) {
          <p>{{ subtitle() }}</p>
        }
      </div>
      <div class="body"><ng-content /></div>
    </dialog>
  `,
  styleUrl: './sheet.scss',
  // quem usa só tira o <app-sheet> da tela: a descida é animada aqui
  host: { 'animate.leave': 'leaving' },
})
export class Sheet implements AfterViewInit {
  readonly heading = input.required<string>();
  readonly subtitle = input('');

  readonly closed = output<void>();

  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private start: { y: number; time: number } | null = null;

  ngAfterViewInit() {
    this.dialog().nativeElement.showModal?.();
  }

  // o fundo escuro faz parte do <dialog>: tocar nele é tocar no próprio elemento
  protected onClick(event: Event) {
    if (event.target === this.dialog().nativeElement) this.closed.emit();
  }

  protected grab(event: PointerEvent) {
    this.start = { y: event.clientY, time: event.timeStamp };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.dialog().nativeElement.classList.add('pulling');
  }

  protected pull(event: PointerEvent) {
    if (this.start) this.move(Math.max(0, event.clientY - this.start.y));
  }

  protected release(event: PointerEvent) {
    if (!this.start) return;
    const distance = event.clientY - this.start.y;
    const speed = distance / Math.max(1, event.timeStamp - this.start.time);
    this.start = null;
    this.dialog().nativeElement.classList.remove('pulling');

    const cancelled = event.type === 'pointercancel';
    if (!cancelled && (distance > CLOSE_DISTANCE || (distance > 24 && speed > CLOSE_SPEED))) {
      this.closed.emit(); // desce a partir de onde o dedo soltou
    } else {
      this.move(0);
    }
  }

  // direto no estilo: seguir o dedo não precisa redesenhar o componente
  private move(distance: number) {
    this.dialog().nativeElement.style.setProperty('--pulled', `${distance}px`);
  }
}
