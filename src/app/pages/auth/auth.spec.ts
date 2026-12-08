import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AUTH_API } from '../../shared/config/auth.config';
import { ThemeService } from '../../shared/services/theme.service';
import { Auth } from './auth';

function setup() {
  TestBed.configureTestingModule({
    imports: [Auth],
    providers: [
      provideRouter([{ path: 'my-projects', children: [] }]),
      provideHttpClient(),
      provideHttpClientTesting(),
    ],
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

  // preenche o login e clica em Entrar, sem a pausa da animação
  const submitLogin = () => {
    TestBed.inject(ThemeService).reducedMotion.set(true);
    type('#auth-email', ' Ana@Example.com ');
    type('#auth-password', 'qualquer senha');
    el.querySelector<HTMLButtonElement>('.submit')!.click();
    return TestBed.inject(HttpTestingController).expectOne(`${AUTH_API}/login`);
  };

  return { fixture, el, type, laneOf, submitLogin };
}

describe('Auth page', () => {
  it('moves the credentials card across the board while the form is filled', () => {
    const { el, type, laneOf } = setup();

    expect(laneOf('Preencher seus dados')).toBe('todo');
    expect(laneOf('Enviar seus dados')).toBe('backlog');
    type('#auth-email', 'ana@example.com');
    expect(laneOf('Preencher seus dados')).toBe('in-progress');
    type('#auth-password', 'qualquer senha');
    expect(laneOf('Preencher seus dados')).toBe('done');
    expect(laneOf('Enviar seus dados')).toBe('todo');
    expect(el.querySelector('h1')?.textContent).toContain('Entrar no Kanbular');
  });

  it('asks for name, a 6+ char password and a matching confirmation on sign up', () => {
    const { fixture, el, type } = setup();

    [...el.querySelectorAll<HTMLButtonElement>('.mode button')][1].click();
    fixture.detectChanges();
    expect(el.querySelector('h1')?.textContent).toContain('Criar sua conta');

    type('#auth-name', '');
    type('#auth-password', 'curta');
    type('#auth-confirm', 'outra');
    const errors = [...el.querySelectorAll('.field-error')].map((e) => e.textContent?.trim());
    expect(errors).toContain('Como podemos te chamar?');
    expect(errors.some((e) => e?.startsWith('Use pelo menos 6 caracteres'))).toBe(true);
    expect(errors).toContain('As senhas não são iguais.');
  });

  it('asks for a number and a special character in the sign up password', () => {
    const { fixture, el, type } = setup();

    [...el.querySelectorAll<HTMLButtonElement>('.mode button')][1].click();
    fixture.detectChanges();
    const passwordError = () => el.querySelector('#auth-password-error')?.textContent?.trim();

    type('#auth-password', 'sem numero');
    expect(passwordError()).toBe('Inclua pelo menos um número.');

    type('#auth-password', 'tem numero 1');
    expect(passwordError()).toContain('caractere especial');

    type('#auth-password', 'tem tudo 1!');
    expect(passwordError()).toBeUndefined();
  });

  it('posts the credentials over HTTPS, keeping the session cookie', () => {
    const { submitLogin } = setup();
    const request = submitLogin();

    expect(AUTH_API.startsWith('https://')).toBe(true);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    // o e-mail vai sem espaços e em minúsculas
    expect(request.request.body).toEqual({ email: 'ana@example.com', password: 'qualquer senha' });
    request.flush(null);
  });

  it('opens the boards when the server accepts the login', async () => {
    const { fixture, el, laneOf, submitLogin } = setup();

    submitLogin().flush(null);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(laneOf('Abrir seus quadros')).toBe('done');
    expect(TestBed.inject(Router).url).toBe('/my-projects');
    // a senha não fica guardada no formulário depois de usada
    expect(el.querySelector<HTMLInputElement>('#auth-password')!.value).toBe('');
  });

  it('shows a friendly error when the server is offline', async () => {
    const { fixture, el, type, laneOf, submitLogin } = setup();

    submitLogin().error(new ProgressEvent('error'), { status: 0 });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('.form-error')?.textContent).toContain('não está disponível');
    expect(laneOf('Enviar seus dados')).toBe('failed');

    // voltar a digitar devolve os cards pra A Fazer
    type('#auth-password', 'qualquer senha!');
    expect(laneOf('Enviar seus dados')).toBe('todo');
    expect(el.querySelector('.form-error')).toBeNull();
  });

  it('does not say whether the e-mail or the password was wrong', async () => {
    const { fixture, el, submitLogin } = setup();

    submitLogin().flush(null, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('.form-error')?.textContent).toContain('E-mail ou senha incorretos.');
  });
});
