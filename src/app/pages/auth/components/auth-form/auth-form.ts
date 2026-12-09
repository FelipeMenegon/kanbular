import { Component, computed, inject, input, model, signal } from '@angular/core';
import { FieldTree, FormField, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { AuthError, AuthService } from '../../../../shared/services/auth.service';
import { ThemeService } from '../../../../shared/services/theme.service';
import {
  AuthMode,
  AuthModel,
  HAS_DIGIT,
  HAS_SPECIAL,
  PASSWORD_MIN,
} from '../../auth-form.model';

// tempo mínimo de cada etapa no quadro ao lado, pra dar pra ver os cards andando
const STEP_DELAY_MS = 450;
// depois do último card chegar em Concluído: o quadro comemora antes de sair
const CELEBRATE_MS = 1500;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const STATUS: Record<string, string> = {
  send: 'Enviando seus dados…',
  session: 'Abrindo seus quadros…',
  done: 'Tudo certo. Entrando…',
};

@Component({
  selector: 'app-auth-form',
  imports: [FormField],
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
  protected readonly error = signal<string | null>(null);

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
    this.clearFailure();
    this.form().confirm().value.set('');
  }

  // a pessoa voltou a digitar: os cards do quadro voltam pra Abertos
  clearFailure() {
    if (this.busy()) return;
    this.error.set(null);
    if (this.auth.progress() !== 'idle') this.auth.reset();
  }

  // ainda não ligado: falta o Client ID no Google Cloud e a rota no backend
  loginWithGoogle() {
    this.error.set('Entrar com o Google ainda não está disponível.');
  }

  errorOf(field: FieldTree<string>) {
    const state = field();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  async onSubmit(event: Event) {
    event.preventDefault();
    this.error.set(null);

    const delay = this.reduceMotion() ? 0 : STEP_DELAY_MS;

    await submit(this.form(), async (form) => {
      const { name, email, password } = form().value();
      try {
        if (this.mode() === 'login') await this.auth.login({ email, password }, delay);
        else await this.auth.register({ name, email, password }, delay);

        // a senha não fica no estado do app depois de usada
        form.password().value.set('');
        form.confirm().value.set('');
        if (delay) await wait(CELEBRATE_MS);
        await this.router.navigateByUrl('/my-projects');
      } catch (error) {
        this.error.set(
          error instanceof AuthError ? error.message : 'Algo deu errado. Tente de novo.',
        );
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
