import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { AUTH_TIMEOUT_MS, AuthService } from '../../shared/services/auth.service';
import { AUTH_API } from '../../shared/config/api.config';
import { CAPTCHA_SITE_KEY } from '../../shared/config/captcha.config';
import { ThemeService } from '../../shared/services/theme.service';
import { Auth } from './auth';

function setup() {
  TestBed.configureTestingModule({
    imports: [Auth],
    providers: [
      provideRouter([
        { path: 'my-projects', children: [] },
        { path: 'confirm-email', children: [] },
      ]),
      provideHttpClient(),
      provideHttpClientTesting(),
      // sem captcha nos testes (não baixa o script da Cloudflare)
      { provide: CAPTCHA_SITE_KEY, useValue: '' },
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
    expect(laneOf('Carregar Informações')).toBe('backlog');
    type('#auth-email', 'ana@example.com');
    expect(laneOf('Preencher seus dados')).toBe('in-progress');
    type('#auth-password', 'qualquer senha');
    expect(laneOf('Preencher seus dados')).toBe('done');
    expect(laneOf('Carregar Informações')).toBe('todo');
    expect(el.querySelector('h1')?.textContent).toContain('Entrar no Kanbular');
  });

  it('does not show an error just for clicking a field and leaving it', () => {
    const { fixture, el } = setup();

    for (const id of ['#auth-email', '#auth-password']) {
      el.querySelector<HTMLInputElement>(id)!.dispatchEvent(new Event('blur'));
    }
    fixture.detectChanges();
    expect(el.querySelectorAll('.field-error').length).toBe(0);

    // tentar enviar vazio mostra os erros de todos os campos
    el.querySelector<HTMLButtonElement>('.submit')!.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.field-error').length).toBe(2);
  });

  it('asks for name, an 8+ char password and a matching confirmation on sign up', () => {
    const { fixture, el, type } = setup();

    [...el.querySelectorAll<HTMLButtonElement>('.mode button')][1].click();
    fixture.detectChanges();
    expect(el.querySelector('h1')?.textContent).toContain('Criar sua conta');

    type('#auth-name', '');
    type('#auth-password', 'curta');
    type('#auth-confirm', 'outra');
    const errors = [...el.querySelectorAll('.field-error')].map((e) => e.textContent?.trim());
    expect(errors).toContain('Como podemos te chamar?');
    expect(errors.some((e) => e?.startsWith('Use pelo menos 8 caracteres'))).toBe(true);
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

  it('posts the credentials to the same address as the page, so the session cookie goes along', () => {
    const { submitLogin } = setup();
    const request = submitLogin();

    // caminho relativo: o proxy do Angular repassa pra API em HTTPS
    expect(AUTH_API.startsWith('/')).toBe(true);
    expect(request.request.method).toBe('POST');
    // o e-mail vai sem espaços e em minúsculas
    expect(request.request.body).toEqual({
      email: 'ana@example.com',
      password: 'qualquer senha',
      captchaToken: '',
    });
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
    // e apagar a senha não faz o campo acusar "Informe sua senha."
    expect(el.querySelector('#auth-password-error')).toBeNull();
  });

  it('takes a new account to confirm the email first', async () => {
    const { fixture, el, type } = setup();
    TestBed.inject(ThemeService).reducedMotion.set(true);
    [...el.querySelectorAll<HTMLButtonElement>('.mode button')][1].click();
    fixture.detectChanges();
    type('#auth-name', 'Ana');
    type('#auth-email', 'ana@example.com');
    type('#auth-password', 'tem tudo 1!');
    type('#auth-confirm', 'tem tudo 1!');
    el.querySelector<HTMLButtonElement>('.submit')!.click();

    TestBed.inject(HttpTestingController)
      .expectOne(`${AUTH_API}/register`)
      .flush({ id: 1, confirmEmail: true });
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/confirm-email');
  });

  it('shows a friendly error when the server is offline', async () => {
    const { fixture, el, type, laneOf, submitLogin } = setup();

    submitLogin().error(new ProgressEvent('error'), { status: 0 });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('.form-error')?.textContent).toContain('não está disponível');
    expect(laneOf('Carregar Informações')).toBe('failed');

    // voltar a digitar devolve os cards pra A Fazer
    type('#auth-password', 'qualquer senha!');
    expect(laneOf('Carregar Informações')).toBe('todo');
    expect(el.querySelector('.form-error')).toBeNull();
  });

  it('gives up and shows an error when the server does not answer', async () => {
    vi.useFakeTimers();
    try {
      const { fixture, el, submitLogin } = setup();

      submitLogin(); // o servidor nunca responde
      await vi.advanceTimersByTimeAsync(AUTH_TIMEOUT_MS);
      fixture.detectChanges();

      expect(el.querySelector('.form-error')?.textContent).toContain('não está disponível');
      expect(el.querySelector<HTMLButtonElement>('.submit')!.disabled).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('says how long to wait when the account has too many wrong passwords', async () => {
    const { fixture, el, submitLogin } = setup();

    submitLogin().flush(
      {
        status: 429,
        detail: 'Muitas senhas erradas nesta conta. Espere 15 minutos e tente de novo.',
      },
      { status: 429, statusText: 'Too Many Requests' },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('.form-error')?.textContent).toContain('Espere 15 minutos');
  });

  it('does not say whether the e-mail or the password was wrong', async () => {
    const { fixture, el, submitLogin } = setup();

    submitLogin().flush(null, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('.form-error')?.textContent).toContain('E-mail ou senha incorretos.');
  });

  it('says when the captcha was refused', async () => {
    const { fixture, el, submitLogin } = setup();

    submitLogin().flush(
      { status: 400, detail: 'Confirme que você não é um robô.', error: 'captcha' },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('.form-error')?.textContent).toContain('não é um robô');
  });

  it('sends the Google button to the API', () => {
    const { el } = setup();
    const auth = TestBed.inject(AuthService);
    const spy = vi.spyOn(auth, 'loginWithGoogle').mockImplementation(() => undefined);

    el.querySelector<HTMLButtonElement>('.google')!.click();

    expect(spy).toHaveBeenCalled();
  });
});

describe('Auth page after a failed Google login', () => {
  it('explains what happened', () => {
    TestBed.configureTestingModule({
      imports: [Auth],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CAPTCHA_SITE_KEY, useValue: '' },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ google: 'erro' }) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(Auth);
    fixture.detectChanges();

    const error = (fixture.nativeElement as HTMLElement).querySelector('.form-error');
    expect(error?.textContent).toContain('Não foi possível entrar com o Google');
  });
});
