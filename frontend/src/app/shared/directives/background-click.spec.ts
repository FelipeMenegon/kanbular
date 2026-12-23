import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BackgroundClick } from './background-click';

@Component({
  imports: [BackgroundClick],
  template: `<div (backgroundClick)="closed = closed + 1"><input type="checkbox" /></div>`,
})
class Host {
  closed = 0;
}

describe('BackgroundClick', () => {
  function render() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const background = (fixture.nativeElement as HTMLElement).querySelector('div')!;
    return { host: fixture.componentInstance, background, inside: background.querySelector('input')! };
  }
  // devolve false quando alguém cancelou o evento
  const fire = (type: string, target: HTMLElement) =>
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));

  it('avisa quando o clique começa e termina no fundo', () => {
    const { host, background } = render();
    fire('mousedown', background);
    fire('click', background);
    expect(host.closed).toBe(1);
  });

  it('não conta uma seleção de texto que termina do lado de fora', () => {
    const { host, background, inside } = render();
    fire('mousedown', inside);
    fire('click', background);
    expect(host.closed).toBe(0);
  });

  it('não cancela os cliques de dentro: caixinhas e botões continuam funcionando', () => {
    const { host, inside } = render();
    expect(fire('mousedown', inside)).toBe(true);
    inside.click();
    expect(inside.checked).toBe(true);
    expect(host.closed).toBe(0);
  });
});
