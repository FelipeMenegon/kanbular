import { Component, computed, inject, signal } from '@angular/core';
import {
  FieldTree,
  FormField,
  applyWhen,
  email,
  form,
  maxLength,
  minLength,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AUTH_API } from '../../../../shared/config/api.config';
import { Device, describeDevice } from '../../../../shared/models/device';
import { Account, AccountService } from '../../../../shared/services/account.service';
import { KnownAccountsService } from '../../../../shared/services/known-accounts.service';
import {
  AuthService,
  ConnectedSession,
  accountErrorMessage,
} from '../../../../shared/services/auth.service';
import { ToastService } from '../../../../shared/services/toast.service';
import {
  HAS_DIGIT,
  HAS_SPECIAL,
  PASSWORD_MAX,
  PASSWORD_MIN,
} from '../../../auth/auth-form.model';
import { PROFILE_LIMITS, SettingsDraft } from '../../settings-draft';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { language, locale, t } from '../../../../shared/i18n/translate';

type ProfileField = 'name' | 'displayName' | 'pronouns' | 'role';

interface EmailModel {
  email: string;
  password: string;
}

interface PasswordModel {
  current: string;
  next: string;
  confirm: string;
}

// Gerenciar conta. Duas formas de salvar convivem aqui:
// - dados pessoais e cookies entram no rascunho da página (barra "Salvar
//   alterações", igual às outras abas);
// - e-mail, senha e sessões salvam na hora, cada um com o seu botão, porque
//   pedem a senha e não dá pra "desfazer" depois.
@Component({
  selector: 'app-manage-account-settings',
  imports: [FormField, RouterLink, TranslatePipe],
  templateUrl: './manage-account-settings.html',
  styleUrl: './manage-account-settings.scss',
})
export class ManageAccountSettings {
  readonly draft = inject(SettingsDraft);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private knownAccounts = inject(KnownAccountsService);
  private accountService = inject(AccountService);

  readonly limits = PROFILE_LIMITS;
  readonly passwordMin = PASSWORD_MIN;
  readonly pronounOptions = ['ela/dela', 'ele/dele', 'elu/delu'];

  readonly user = this.auth.user;
  readonly hasPassword = computed(() => this.user()?.hasPassword ?? false);

  // a API manda pra cá quando o login com Google tirou a senha antiga da conta
  readonly passwordRemoved =
    inject(ActivatedRoute).snapshot.queryParamMap.get('google') === 'senha';

  // ---------- dados pessoais (rascunho) ----------

  // sem nome público, os outros veem o primeiro nome
  readonly firstName = computed(() => this.draft.account().name.trim().split(/\s+/)[0] ?? '');

  // erros só aparecem depois que a pessoa sai do campo
  private readonly touched = signal(new Set<ProfileField>());

  set<K extends ProfileField>(key: K, value: Account[K]) {
    this.draft.account.update((account) => ({ ...account, [key]: value }));
  }

  touch(field: ProfileField) {
    this.touched.update((t) => new Set(t).add(field));
  }

  profileError(field: ProfileField) {
    return this.touched().has(field) ? this.draft.accountErrors()[field] : null;
  }

  setRememberAccounts(on: boolean) {
    this.draft.privacy.set({ rememberAccounts: on });
  }

  // ---------- e-mail ----------

  readonly editingEmail = signal(false);
  readonly emailError = signal<string | null>(null);
  private readonly emailModel = signal<EmailModel>({ email: '', password: '' });
  readonly emailForm = form(this.emailModel, (p) => {
    required(p.email, { message: t('Informe o novo e-mail.') });
    email(p.email, { message: t('Esse e-mail não parece válido.') });
    maxLength(p.email, 254, { message: t('E-mail longo demais.') });
    validate(p.email, ({ value }) =>
      value().trim().toLowerCase() === this.user()?.email
        ? { kind: 'same', message: t('Esse já é o seu e-mail.') }
        : null,
    );
    required(p.password, { message: t('Confirme com a sua senha.') });
  });

  openEmail() {
    this.emailForm().reset({ email: '', password: '' });
    this.emailError.set(null);
    this.editingEmail.set(true);
  }

  closeEmail() {
    this.editingEmail.set(false);
    this.emailForm().reset({ email: '', password: '' });
  }

  async saveEmail(event: Event) {
    event.preventDefault();
    this.emailError.set(null);

    await submit(this.emailForm, async (f) => {
      const { email, password } = f().value();
      try {
        await this.auth.changeEmail(email, password);
        this.closeEmail();
        this.toast.success(t('E-mail alterado. Use o novo e-mail na próxima vez que entrar.'));
        if (this.user()?.confirmEmail) this.router.navigateByUrl('/confirm-email');
      } catch (error) {
        this.emailError.set(accountErrorMessage(error));
        f.password().reset('');
      }
      return undefined;
    });
  }

  // ---------- senha ----------

  readonly editingPassword = signal(false);
  readonly passwordError = signal<string | null>(null);
  readonly showPasswords = signal(false);
  private readonly passwordModel = signal<PasswordModel>({ current: '', next: '', confirm: '' });
  readonly passwordForm = form(this.passwordModel, (p) => {
    // conta do Google sem senha ainda: não tem "senha atual"
    applyWhen(
      p,
      () => this.hasPassword(),
      (r) => required(r.current, { message: t('Informe a senha atual.') }),
    );

    // as mesmas regras do cadastro (e da API)
    required(p.next, { message: t('Escolha a nova senha.') });
    minLength(p.next, PASSWORD_MIN, { message: t('Use pelo menos {min} caracteres.', { min: PASSWORD_MIN }) });
    maxLength(p.next, PASSWORD_MAX, { message: t('Use no máximo {max} caracteres.', { max: PASSWORD_MAX }) });
    validate(p.next, ({ value }) =>
      value() && !HAS_DIGIT.test(value())
        ? { kind: 'digit', message: t('Inclua pelo menos um número.') }
        : null,
    );
    validate(p.next, ({ value }) =>
      value() && !HAS_SPECIAL.test(value())
        ? { kind: 'special', message: t('Inclua pelo menos um caractere especial, como ! @ # ou .') }
        : null,
    );

    required(p.confirm, { message: t('Repita a nova senha.') });
    validate(p.confirm, ({ value, valueOf }) =>
      value() && value() !== valueOf(p.next)
        ? { kind: 'mismatch', message: t('As senhas não são iguais.') }
        : null,
    );
  });

  openPassword() {
    this.passwordForm().reset({ current: '', next: '', confirm: '' });
    this.passwordError.set(null);
    this.showPasswords.set(false);
    this.editingPassword.set(true);
  }

  closePassword() {
    this.editingPassword.set(false);
    // a senha não fica guardada no estado do app depois de usada
    this.passwordForm().reset({ current: '', next: '', confirm: '' });
  }

  async savePassword(event: Event) {
    event.preventDefault();
    this.passwordError.set(null);
    const created = !this.hasPassword();

    await submit(this.passwordForm, async (f) => {
      const { current, next } = f().value();
      try {
        await this.auth.changePassword(created ? null : current, next);
        this.closePassword();
        this.toast.success(
          created
            ? t('Senha criada. Agora você também entra com e-mail e senha.')
            : t('Senha alterada. As outras sessões foram encerradas.'),
        );
        this.loadSessions();
      } catch (error) {
        this.passwordError.set(accountErrorMessage(error));
        f.current().reset('');
      }
      return undefined;
    });
  }

  // mostra o erro do campo depois que a pessoa saiu dele ou tentou enviar
  fieldError(field: FieldTree<string>) {
    const state = field();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  // ---------- sessões conectadas ----------

  readonly sessions = signal<ConnectedSession[] | null>(null);
  readonly sessionsError = signal<string | null>(null);
  // id da sessão sendo encerrada, ou 'others' no "sair de todos os outros"
  readonly ending = signal<string | null>(null);

  readonly otherSessions = computed(() => (this.sessions() ?? []).filter((s) => !s.current));

  private relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  private dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });

  constructor() {
    this.loadSessions();
  }

  async loadSessions() {
    this.sessionsError.set(null);
    try {
      this.sessions.set(await this.auth.sessions());
    } catch (error) {
      this.sessionsError.set(accountErrorMessage(error));
    }
  }

  async end(session: ConnectedSession) {
    this.ending.set(session.id);
    try {
      await this.auth.endSession(session.id);
      this.sessions.update((list) => list?.filter((s) => s.id !== session.id) ?? null);
      this.toast.success(t('Sessão encerrada: {device}.', { device: this.deviceOf(session).label }));
    } catch (error) {
      this.toast.error(accountErrorMessage(error));
    } finally {
      this.ending.set(null);
    }
  }

  async endOthers() {
    this.ending.set('others');
    try {
      await this.auth.endOtherSessions();
      this.sessions.update((list) => list?.filter((s) => s.current) ?? null);
      this.toast.success(t('Você saiu de todos os outros lugares.'));
    } catch (error) {
      this.toast.error(accountErrorMessage(error));
    } finally {
      this.ending.set(null);
    }
  }

  // ---------- baixar os dados ----------

  // Um link, e não o HttpClient: o navegador grava o .zip no disco conforme chega
  // e mostra o andamento, sem guardar tudo na memória da página.
  // o link não passa pelo interceptor: o idioma vai no endereço
  readonly exportUrl = `${AUTH_API}/me/export?lang=${language}`;

  // ---------- excluir conta ----------

  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);
  // senha (conta com senha) ou e-mail (conta do Google sem senha)
  private readonly deleteModel = signal({ confirmation: '' });
  readonly deleteForm = form(this.deleteModel, (p) => {
    // a mensagem depende do tipo de conta, por isso validate e não required
    validate(p.confirmation, ({ value }) =>
      !value().trim()
        ? {
            kind: 'required',
            message: this.hasPassword() ? t('Confirme com a sua senha.') : t('Digite o e-mail da conta.'),
          }
        : null,
    );
    validate(p.confirmation, ({ value }) =>
      !this.hasPassword() && value() && value().trim().toLowerCase() !== this.user()?.email
        ? { kind: 'email', message: t('Esse não é o e-mail da sua conta.') }
        : null,
    );
  });

  openDelete() {
    this.deleteForm().reset({ confirmation: '' });
    this.deleteError.set(null);
    this.deleting.set(true);
  }

  closeDelete() {
    this.deleting.set(false);
    this.deleteForm().reset({ confirmation: '' });
  }

  async deleteAccount(event: Event) {
    event.preventDefault();
    this.deleteError.set(null);
    const id = this.user()?.id;

    await submit(this.deleteForm, async (f) => {
      const { confirmation } = f().value();
      try {
        await this.auth.deleteAccount(
          this.hasPassword() ? { password: confirmation } : { email: confirmation },
        );
      } catch (error) {
        this.deleteError.set(accountErrorMessage(error));
        f.confirmation().reset('');
        return undefined;
      }

      // some também do "Trocar conta" e do que ficou guardado neste navegador
      if (id !== undefined) {
        this.knownAccounts.forget(id);
        this.accountService.forgetSaved(id);
      }

      // rascunho pendente não pode segurar a saída da página (canLeave)
      this.draft.discard();
      await this.router.navigateByUrl('/login');
      this.toast.success(t('Sua conta foi excluída.'));
      return undefined;
    });
  }

  deviceOf(session: ConnectedSession): Device {
    return describeDevice(session.userAgent);
  }

  // "agora", "há 5 minutos", "há 2 horas", "há 3 dias"
  timeAgo(iso: string) {
    const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
    if (Math.abs(minutes) < 1) return t('agora');
    if (Math.abs(minutes) < 60) return this.relative.format(minutes, 'minute');

    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 24) return this.relative.format(hours, 'hour');

    return this.relative.format(Math.round(hours / 24), 'day');
  }

  formatDate(iso: string) {
    return this.dateFormat.format(new Date(iso));
  }
}
