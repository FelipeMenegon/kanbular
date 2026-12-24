import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, SessionUser } from '../../shared/services/auth.service';
import { confirmEmailGuard } from '../../shared/guards/auth.guard';
import { ConfirmEmail } from './confirm-email';

const CODE_URL = '/api/auth/me/email/code';
const CONFIRM_URL = '/api/auth/me/email/confirm';
const ANA = { id: 1, email: 'ana@example.com', confirmEmail: true } as SessionUser;

describe('ConfirmEmail', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ConfirmEmail],
      providers: [
        provideRouter([
          { path: 'my-projects', children: [] },
          { path: 'confirm-email', canActivate: [confirmEmailGuard], children: [] },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).user.set(ANA);
  });

  async function open(waitSeconds = 60) {
    const fixture = TestBed.createComponent(ConfirmEmail);
    http.expectOne(CODE_URL).flush({ waitSeconds });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const type = async (code: string) => {
      const input = el.querySelector<HTMLInputElement>('#confirm-code')!;
      input.value = code;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };
    return { fixture, el, type };
  }

  it('sends the code when it opens and waits before sending another', async () => {
    const { el } = await open(42);
    const resend = el.querySelector<HTMLButtonElement>('.actions button')!;

    expect(el.textContent).toContain('ana@example.com');
    expect(resend.textContent).toContain('Reenviar em 42 s');
    expect(resend.disabled).toBe(true);
  });

  it('confirms with the code, even pasted with spaces, and goes on to the projects', async () => {
    const { fixture, type } = await open();
    const typed = type(' 123 456 ');
    const request = http.expectOne(CONFIRM_URL);
    expect(request.request.body).toEqual({ code: '123456' });
    request.flush({ ...ANA, confirmEmail: false });
    await typed;
    await fixture.whenStable();

    expect(TestBed.inject(AuthService).user()?.confirmEmail).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/my-projects');
  });

  it('shows why the code was refused and does not ask the API about an incomplete one', async () => {
    const { fixture, el, type } = await open();
    await type('123');
    http.expectNone(CONFIRM_URL);
    expect(el.querySelector('.error')?.textContent).toContain('6 números');

    const typed = type('123456');
    http
      .expectOne(CONFIRM_URL)
      .flush({ detail: 'Código incorreto. Confira o e-mail mais recente.' }, { status: 400, statusText: 'x' });
    await typed;
    await fixture.whenStable();
    expect(el.querySelector('.error')?.textContent).toContain('Código incorreto');
  });

  it('only opens for who still has to confirm', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/confirm-email');
    expect(router.url).toBe('/confirm-email');

    await router.navigateByUrl('/my-projects');
    TestBed.inject(AuthService).user.set({ ...ANA, confirmEmail: false });
    await router.navigateByUrl('/confirm-email');
    expect(router.url).toBe('/my-projects');
  });
});
