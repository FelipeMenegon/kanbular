import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ThemeService } from '../../shared/services/theme.service';
import { Auth } from './auth';

function setup() {
  TestBed.configureTestingModule({
    imports: [Auth],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(Auth);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;

  const type = (selector: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  };
  const laneOf = (title: string) =>
    [...el.querySelectorAll('.step')]
      .find((card) => card.textContent?.includes(title))!
      .className.split(' ')
      .find((name) => name !== 'step' && name !== 'nudge');

  return { fixture, el, type, laneOf };
}

describe('Auth page', () => {
  it('moves the credentials card across the board while the form is filled', () => {
    const { el, type, laneOf } = setup();

    expect(laneOf('Preencher seus dados')).toBe('todo');
    expect(laneOf('Conectar ao servidor')).toBe('backlog');
    type('#auth-email', 'ana@example.com');
    expect(laneOf('Preencher seus dados')).toBe('in-progress');
    type('#auth-password', 'qualquer senha');
    expect(laneOf('Preencher seus dados')).toBe('done');
    expect(laneOf('Conectar ao servidor')).toBe('todo');
    expect(el.querySelector('h1')?.textContent).toContain('Entrar no Kanbular');
  });

  it('asks for name, a 15+ char password and a matching confirmation on sign up', () => {
    const { fixture, el, type } = setup();

    [...el.querySelectorAll<HTMLButtonElement>('.mode button')][1].click();
    fixture.detectChanges();
    expect(el.querySelector('h1')?.textContent).toContain('Criar sua conta');

    type('#auth-name', '');
    type('#auth-password', 'curta');
    type('#auth-confirm', 'outra');
    const errors = [...el.querySelectorAll('.field-error')].map((e) => e.textContent?.trim());
    expect(errors).toContain('Como podemos te chamar?');
    expect(errors.some((e) => e?.startsWith('Use pelo menos 15 caracteres'))).toBe(true);
    expect(errors).toContain('As senhas não são iguais.');
  });

  it('refuses to send anything while the server key is not pinned', async () => {
    const { fixture, el, type, laneOf } = setup();
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(ThemeService).reducedMotion.set(true); // sem a pausa da animação

    type('#auth-email', 'ana@example.com');
    type('#auth-password', 'qualquer senha');
    el.querySelector<HTMLButtonElement>('.submit')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    http.verify(); // nenhuma requisição saiu
    expect(el.querySelector('.form-error')?.textContent).toContain('Nada foi enviado');
    expect(laneOf('Conectar ao servidor')).toBe('failed');

    // voltar a digitar devolve os cards pra A Fazer
    type('#auth-password', 'qualquer senha!');
    expect(laneOf('Conectar ao servidor')).toBe('todo');
    expect(el.querySelector('.form-error')).toBeNull();
  });
});
