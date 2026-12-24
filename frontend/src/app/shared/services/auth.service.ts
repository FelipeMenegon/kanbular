import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT, Service, computed, inject, signal } from '@angular/core';
import { TimeoutError, firstValueFrom, timeout } from 'rxjs';
import { AUTH_API } from '../config/api.config';
import { CONTACT_EMAIL } from '../config/contact.config';
import { t } from '../i18n/translate';

// Login no jeito padrão:
// 1. o navegador manda e-mail e senha pro servidor. Quem protege o caminho é o
//    HTTPS (os navegadores atuais já usam troca de chaves pós-quântica nele);
// 2. o servidor compara a senha com o hash guardado no banco (ele nunca guarda
//    a senha em si);
// 3. se estiver certa, ele responde com um cookie de sessão HttpOnly, que o
//    JavaScript não consegue ler. O navegador manda esse cookie sozinho nas
//    próximas requisições, e é assim que o servidor sabe quem é você.

// Etapas que a página mostra como cards no quadro, na ordem:
// send: os dados estão indo pro servidor e ele está conferindo a senha
// session: o servidor aceitou e mandou o cookie; o app abre os quadros
export const AUTH_STEPS = ['send', 'session'] as const;
export type AuthStep = (typeof AUTH_STEPS)[number];

export type AuthProgress = AuthStep | 'idle' | 'done';

type AuthPurpose = 'login' | 'register';

export interface LoginCredentials {
  email: string;
  password: string;
  // token do captcha (Turnstile); a API confere com a Cloudflare
  captchaToken: string;
}

export interface RegisterCredentials extends LoginCredentials {
  name: string;
}

// quem está logado, como a API devolve no login, no cadastro e no /me
export interface SessionUser {
  id: number;
  name: string; // nome completo
  displayName: string; // nome público ('' = usa o primeiro nome)
  pronouns: string;
  jobTitle: string;
  email: string;
  hasPassword: boolean; // false = conta do Google que ainda não criou senha
  avatarColor: string; // '' = nunca salvou o avatar
  photo: string | null; // data URL já reduzida
  newTerms: string | null; // versão dos Termos que falta aceitar (null = em dia)
  confirmEmail: boolean; // falta confirmar o e-mail com o código
}

// o que dá pra mudar em PUT /api/auth/me
export interface ProfileUpdate {
  name: string;
  displayName: string;
  pronouns: string;
  jobTitle: string;
  avatarColor: string;
  photo?: string; // data URL; '' = tirar a foto; sem o campo, fica a que está
}

// um lugar onde a conta está logada (GET /api/auth/me/sessions)
export interface ConnectedSession {
  id: string;
  userAgent: string; // o Angular transforma em "Chrome no Windows" (ver device.ts)
  createdAt: string;
  lastSeenAt: string;
  current: boolean; // é este navegador
}

// Mensagens genéricas de propósito: "e-mail ou senha incorretos" nunca diz
// qual dos dois errou, pra ninguém descobrir quais e-mails têm conta.
const MESSAGES = {
  unavailable: t('O servidor de login não está disponível agora. Tente de novo daqui a pouco.'),
  credentials: t('E-mail ou senha incorretos.'),
  register: t('Não foi possível criar a conta com esses dados.'),
  throttled: t('Muitas tentativas seguidas. Espere um minuto e tente de novo.'),
  blocked: t('Esta conta está bloqueada. Fale com o suporte: {email}', { email: CONTACT_EMAIL }),
  captcha: t('Não conseguimos confirmar que você não é um robô. Tente de novo.'),
  unknown: t('Algo deu errado. Tente de novo.'),
};

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

// se o servidor não responder nesse tempo, o login desiste e avisa a pessoa
// (sem isso, um servidor travado deixaria o botão em "Entrando…" pra sempre)
export const AUTH_TIMEOUT_MS = 15_000;

@Service()
export class AuthService {
  private http = inject(HttpClient);
  private document = inject(DOCUMENT);

  // em que etapa o login está (o quadro da página anda conforme isso muda)
  readonly progress = signal<AuthProgress>('idle');
  readonly failedStep = signal<AuthStep | null>(null);

  // quem está logado agora (null = ninguém). O cookie é HttpOnly, então o
  // Angular não consegue lê-lo: quem diz se há sessão é o servidor, no /me.
  readonly user = signal<SessionUser | null>(null);

  // só muda quando alguém entra ou sai (trocar o nome não conta): é o que os
  // outros services observam pra buscar ou esquecer os dados
  readonly loggedIn = computed(() => this.user() !== null);

  // GET /api/auth/me: pergunta ao servidor se o cookie ainda vale.
  // Depois da primeira resposta positiva, não pergunta de novo a cada troca de
  // página; se a sessão expirar, a próxima chamada da API volta 401 e o
  // sessionInterceptor manda pro login.
  async checkSession(): Promise<boolean> {
    if (this.user()) return true;

    try {
      this.user.set(await firstValueFrom(this.http.get<SessionUser>(`${AUTH_API}/me`)));
      return true;
    } catch {
      this.user.set(null);
      return false;
    }
  }

  // A conexão ao vivo caiu: foi só a internet ou a sessão acabou? Devolve false
  // só quando o servidor diz que acabou (401). Ver realtime.service.ts.
  async stillLoggedIn(): Promise<boolean> {
    try {
      await firstValueFrom(this.http.get(`${AUTH_API}/me`));
      return true;
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) return true;
      this.user.set(null);
      return false;
    }
  }

  // POST /api/auth/logout: o servidor manda o navegador apagar o cookie
  async logout() {
    try {
      await firstValueFrom(this.http.post(`${AUTH_API}/logout`, null));
    } finally {
      // mesmo se a chamada falhar, o app esquece quem estava logado
      this.user.set(null);
    }
  }

  // PUT /api/auth/me: nomes, pronomes, cargo e avatar
  async updateProfile(profile: ProfileUpdate) {
    this.user.set(await firstValueFrom(this.http.put<SessionUser>(`${AUTH_API}/me`, profile)));
  }

  // PUT /api/auth/me/password. current: null quando a conta (do Google)
  // ainda não tem senha. A API também encerra as outras sessões.
  async changePassword(current: string | null, next: string) {
    const body = { currentPassword: current, newPassword: next };
    this.user.set(
      await firstValueFrom(this.http.put<SessionUser>(`${AUTH_API}/me/password`, body)),
    );
  }

  // PUT /api/auth/me/email: pede a senha pra confirmar que é a dona da conta
  async changeEmail(email: string, password: string) {
    const body = { newEmail: normalizeEmail(email), password };
    this.user.set(await firstValueFrom(this.http.put<SessionUser>(`${AUTH_API}/me/email`, body)));
  }

  // POST /api/auth/me/email/code: manda o código que confirma o e-mail. Devolve quantos
  // segundos faltam pra poder pedir outro.
  async sendEmailCode() {
    const url = `${AUTH_API}/me/email/code`;
    return (await firstValueFrom(this.http.post<{ waitSeconds: number }>(url, null))).waitSeconds;
  }

  async confirmEmail(code: string) {
    this.user.set(
      await firstValueFrom(this.http.post<SessionUser>(`${AUTH_API}/me/email/confirm`, { code })),
    );
  }

  // DELETE /api/auth/me: apaga a conta e tudo que é dela. Confirma com a senha
  // ou, na conta do Google sem senha, com o e-mail digitado de novo. A API já
  // apaga o cookie; aqui o app esquece quem estava logado.
  async deleteAccount(confirmation: { password?: string; email?: string }) {
    await firstValueFrom(this.http.delete<void>(`${AUTH_API}/me`, { body: confirmation }));
    this.user.set(null);
  }

  // PUT /api/auth/me/terms: aceita a versão nova dos Termos
  async acceptTerms(version: string) {
    this.user.set(await firstValueFrom(this.http.put<SessionUser>(`${AUTH_API}/me/terms`, { version })));
  }

  // ---- sessões conectadas ----

  sessions() {
    return firstValueFrom(this.http.get<ConnectedSession[]>(`${AUTH_API}/me/sessions`));
  }

  endSession(id: string) {
    return firstValueFrom(this.http.delete<void>(`${AUTH_API}/me/sessions/${id}`));
  }

  endOtherSessions() {
    return firstValueFrom(this.http.delete<void>(`${AUTH_API}/me/sessions`));
  }

  // Login com Google: a página inteira vai pra API, que manda pro Google.
  // Na volta, a API já criou a sessão e devolve pra /my-projects (ou pra
  // /login?google=erro). Não dá pra fazer com HttpClient porque a tela de
  // login do Google precisa abrir no navegador.
  loginWithGoogle() {
    this.document.location.assign(`${AUTH_API}/google`);
  }

  login(credentials: LoginCredentials) {
    return this.run('login', {
      email: normalizeEmail(credentials.email),
      password: credentials.password,
      captchaToken: credentials.captchaToken,
    });
  }

  register(credentials: RegisterCredentials) {
    return this.run('register', {
      name: credentials.name.trim(),
      email: normalizeEmail(credentials.email),
      password: credentials.password,
      captchaToken: credentials.captchaToken,
    });
  }

  reset() {
    this.progress.set('idle');
    this.failedStep.set(null);
  }

  private async run(purpose: AuthPurpose, body: Record<string, string>) {
    this.failedStep.set(null);

    try {
      this.progress.set('send');

      // POST /api/auth/login (ou /register). Se der certo, a resposta traz o
      // cookie de sessão (o navegador guarda sozinho) e os dados de quem entrou.
      const user = await firstValueFrom(
        this.http
          .post<SessionUser | null>(`${AUTH_API}/${purpose}`, body)
          .pipe(timeout(AUTH_TIMEOUT_MS)),
      );
      this.user.set(user);

      this.progress.set('done');
    } catch (error) {
      this.failedStep.set('send');
      throw toAuthError(error, purpose);
    }
  }
}

function detailOf(error: HttpErrorResponse): string | null {
  const detail: unknown = error.error?.detail;
  return typeof detail === 'string' ? detail : null;
}

// as mensagens da API vêm com ou sem o ponto final
const sentence = (detail: string) => `${detail.replace(/\.$/, '')}.`;

// "Ana@Email.com " e "ana@email.com" são o mesmo e-mail
function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

// transforma o erro técnico (código HTTP) numa mensagem pra pessoa
function toAuthError(error: unknown, purpose: AuthPurpose): AuthError {
  // o servidor não respondeu a tempo (ver AUTH_TIMEOUT_MS)
  if (error instanceof TimeoutError) return new AuthError(MESSAGES.unavailable);

  if (error instanceof HttpErrorResponse) {
    // 0 = nem chegou no servidor; 5xx = o servidor quebrou
    if (error.status === 0 || error.status >= 500) return new AuthError(MESSAGES.unavailable);
    // 429 = "Too Many Requests": o servidor está barrando tentativas demais
    // (senhas erradas demais numa conta: a API diz quanto esperar)
    if (error.status === 429) return new AuthError(detailOf(error) ?? MESSAGES.throttled);
    // 403 = a senha está certa, mas a conta foi bloqueada
    if (error.status === 403) return new AuthError(MESSAGES.blocked);
    // a API marca o erro do captcha com { error: "captcha" }
    if (error.status === 400 && error.error?.error === 'captcha') {
      return new AuthError(MESSAGES.captcha);
    }
    if (purpose === 'login' && (error.status === 400 || error.status === 401)) {
      return new AuthError(MESSAGES.credentials);
    }
    // no cadastro a API explica o problema no campo "detail" do erro
    // (ex.: { "detail": "Esse email já está cadastrado" })
    if (purpose === 'register' && (error.status === 400 || error.status === 409)) {
      const detail = error.error?.detail;
      return new AuthError(typeof detail === 'string' ? sentence(detail) : MESSAGES.register);
    }
  }

  return new AuthError(MESSAGES.unknown);
}

// Erro das telas de Gerenciar conta (perfil, senha, e-mail, sessões) virando
// texto pra pessoa. Lá a API explica o motivo no "detail" (ex.: "Senha atual
// incorreta", "Esse email já está cadastrado").
export function accountErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0 || error.status >= 500) return MESSAGES.unavailable;
    if (error.status === 429) return detailOf(error) ?? MESSAGES.throttled;

    // toda recusa vem com o motivo (400, 404, 409, 413...)
    const detail = detailOf(error);
    if (detail) return sentence(detail);
  }

  return MESSAGES.unknown;
}
