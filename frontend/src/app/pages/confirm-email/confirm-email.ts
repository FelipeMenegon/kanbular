import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { AuthService, accountErrorMessage } from '../../shared/services/auth.service';
import { ToastService } from '../../shared/services/toast.service';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';
import { t } from '../../shared/i18n/translate';

// Confirmar o e-mail com o código de 6 números. Abre depois de criar a conta ou de trocar
// o e-mail, e pelo aviso do sino. Quem manda o código é esta tela, ao abrir.
@Component({
  selector: 'app-confirm-email',
  imports: [FormField, RouterLink, TranslatePipe],
  templateUrl: './confirm-email.html',
  styleUrl: './confirm-email.scss',
})
export class ConfirmEmail {
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  protected readonly email = computed(() => this.auth.user()?.email ?? '');
  protected readonly error = signal<string | null>(null);
  protected readonly sending = signal(false);

  // segundos até poder pedir outro código
  protected readonly wait = signal(0);

  private readonly model = signal({ code: '' });
  protected readonly codeForm = form(this.model);

  constructor() {
    const timer = setInterval(() => this.wait.update((s) => Math.max(0, s - 1)), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    this.send();
  }

  async send() {
    if (this.sending()) return;
    this.sending.set(true);
    this.error.set(null);
    try {
      this.wait.set(await this.auth.sendEmailCode());
    } catch (error) {
      this.error.set(accountErrorMessage(error));
    } finally {
      this.sending.set(false);
    }
  }

  async confirm(event: Event) {
    event.preventDefault();
    this.error.set(null);

    const code = this.model().code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) {
      this.error.set(t('O código tem 6 números.'));
      return;
    }

    await submit(this.codeForm, async () => {
      try {
        await this.auth.confirmEmail(code);
        this.toast.success(t('E-mail confirmado!'));
        this.leave();
      } catch (error) {
        this.error.set(accountErrorMessage(error));
      }
      return undefined;
    });
  }

  // por /my-projects: o authGuard ainda leva pro convite que estava esperando o login
  protected leave() {
    this.router.navigateByUrl('/my-projects');
  }
}
