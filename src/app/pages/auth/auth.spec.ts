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
      .find((name) => name !== 'step');

  return { fixture, el, type, laneOf };
}

describe('Auth page', () => {
  it('moves the credentials card across the board while the form is filled', () => {
    const { el, type, laneOf } = setup();

    expect(laneOf('Suas credenciais')).toBe('todo');
    type('#auth-email', 'ana@example.com');
    expect(laneOf('Suas credenciais')).toBe('doing');
    type('#auth-password', 'qualquer senha');
    expect(laneOf('Suas credenciais')).toBe('done');
    expect(laneOf('Verificar servidor')).toBe('todo');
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
    expect(laneOf('Verificar servidor')).toBe('failed');

    // voltar a digitar devolve os cards pro "A fazer"
    type('#auth-password', 'qualquer senha!');
    expect(laneOf('Verificar servidor')).toBe('todo');
    expect(el.querySelector('.form-error')).toBeNull();
  });
});
