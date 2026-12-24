import { Component, computed, inject, input, model, signal, viewChild } from '@angular/core';
import { FieldTree, FormField, submit } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Captcha } from '../../../../shared/components/captcha/captcha';
import { CAPTCHA_SITE_KEY } from '../../../../shared/config/captcha.config';
import { CONTACT_EMAIL } from '../../../../shared/config/contact.config';
import { AuthError, AuthService } from '../../../../shared/services/auth.service';
import { ThemeService } from '../../../../shared/services/theme.service';
import {
  AuthMode,
  AuthModel,
  HAS_DIGIT,
  HAS_SPECIAL,
  PASSWORD_MIN,
} from '../../auth-form.model';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { t } from '../../../../shared/i18n/translate';

// só o tempo de ver o último card chegar em Concluído no quadro ao lado
const CELEBRATE_MS = 400;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const STATUS: Record<string, string> = {
  send: t('Enviando seus dados…'),
  session: t('Abrindo seus quadros…'),
  done: t('Tudo certo. Entrando…'),
};

// a API devolve pra /login?google=... quando o login com Google não deu certo
const GOOGLE_ERRORS: Record<string, string> = {
  indisponivel: t('O login com Google ainda não foi configurado no servidor.'),
  erro: t('Não foi possível entrar com o Google. Tente de novo.'),
  bloqueada: t('Esta conta está bloqueada. Fale com o suporte: {email}', { email: CONTACT_EMAIL }),
};

@Component({
  selector: 'app-auth-form',
  imports: [FormField, Captcha, RouterLink, TranslatePipe],
  templateUrl: './auth-form.html',
  styleUrl: './auth-form.scss',
})
export class AuthForm {
  private auth = inject(AuthService);
  private router = inject(Router);
  private theme = inject(ThemeService);

  readonly form = input.required<FieldTree<AuthModel>>();
  readonly mode = model.required<AuthMode>();

  protected readonly showPassword = signal(false);
  protected readonly error = signal<string | null>(
    GOOGLE_ERRORS[inject(ActivatedRoute).snapshot.queryParamMap.get('google') ?? ''] ?? null,
  );

  // captcha: o token que o widget entrega quando confirma que é uma pessoa
  private captchaEnabled = !!inject(CAPTCHA_SITE_KEY);
  private captcha = viewChild(Captcha);
  protected readonly captchaToken = signal('');

  // a pessoa já clicou em Entrar/Criar conta: a partir daí todo erro aparece,
  // mesmo nos campos que ela nem chegou a mexer
  private readonly attempted = signal(false);

  protected readonly isRegister = computed(() => this.mode() === 'register');
  protected readonly busy = computed(() => this.form()().submitting());
  protected readonly status = computed(() => STATUS[this.auth.progress()] ?? '');

  protected readonly passwordMin = PASSWORD_MIN;

  // 0 a 1: quanto da regra de senha já foi cumprido (só no cadastro).
  // Tamanho, número e caractere especial valem um terço cada.
  protected readonly strength = computed(() => {
    const value = this.form().password().value();
    const length = Math.min(value.length / PASSWORD_MIN, 1);
    const digit = HAS_DIGIT.test(value) ? 1 : 0;
    const special = HAS_SPECIAL.test(value) ? 1 : 0;
    return (length + digit + special) / 3;
  });

  setMode(mode: AuthMode) {
    if (mode === this.mode() || this.busy()) return;
    this.mode.set(mode);
    this.attempted.set(false);
    this.clearFailure();
    this.form().confirm().value.set('');
  }

  // a pessoa voltou a digitar: os cards do quadro voltam pra A Fazer
  clearFailure() {
    if (this.busy()) return;
    this.error.set(null);
    if (this.auth.progress() !== 'idle') this.auth.reset();
  }

  // a página vai pra API, que leva ao Google e volta já logada
  loginWithGoogle() {
    this.auth.loginWithGoogle();
  }

  // Só mostra o erro de um campo depois que a pessoa digitou nele e saiu
  // (touched + dirty) ou depois que tentou enviar. Só clicar e sair não conta.
  errorOf(field: FieldTree<string>) {
    const state = field();
    const show = this.attempted() || (state.touched() && state.dirty());
    return show ? (state.errors()[0]?.message ?? null) : null;
  }

  async onSubmit(event: Event) {
    event.preventDefault();
    this.error.set(null);
    this.attempted.set(true);

    await submit(this.form(), async (form) => {
      const { name, email, password } = form().value();
      const captchaToken = this.captchaToken();

      // o widget ainda não confirmou (ou a pessoa ainda não marcou a caixinha)
      if (this.captchaEnabled && !captchaToken) {
        this.error.set(t('Confirme que você não é um robô e tente de novo.'));
        return undefined;
      }

      try {
        if (this.mode() === 'login') await this.auth.login({ email, password, captchaToken });
        else await this.auth.register({ name, email, password, captchaToken });

        // a senha não fica no estado do app depois de usada. reset('') apaga o
        // valor e também o "tocado/alterado", senão o campo vazio acusaria erro
        this.attempted.set(false);
        form.password().reset('');
        form.confirm().reset('');
        if (!this.reduceMotion()) await wait(CELEBRATE_MS);
        // conta nova: confirma o e-mail primeiro (dá pra deixar pra depois)
        const confirm = this.mode() === 'register' && this.auth.user()?.confirmEmail;
        await this.router.navigateByUrl(confirm ? '/confirm-email' : '/my-projects');
      } catch (error) {
        this.error.set(
          error instanceof AuthError ? error.message : t('Algo deu errado. Tente de novo.'),
        );
        // cada token do captcha vale uma tentativa só: pede outro
        this.captcha()?.reset();
      }
      return undefined;
    });
  }

  private reduceMotion() {
    return (
      this.theme.reducedMotion() ||
      (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
    );
  }
}
