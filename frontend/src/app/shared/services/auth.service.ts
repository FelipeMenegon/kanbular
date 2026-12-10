import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AUTH_API } from '../config/auth.config';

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
}

export interface RegisterCredentials extends LoginCredentials {
  name: string;
}

// Mensagens genéricas de propósito: "e-mail ou senha incorretos" nunca diz
// qual dos dois errou, pra ninguém descobrir quais e-mails têm conta.
const MESSAGES = {
  unavailable: 'O servidor de login não está disponível agora. Tente de novo daqui a pouco.',
  credentials: 'E-mail ou senha incorretos.',
  register: 'Não foi possível criar a conta com esses dados.',
  throttled: 'Muitas tentativas seguidas. Espere um pouco e tente de novo.',
  unknown: 'Algo deu errado. Tente de novo.',
};

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Service()
export class AuthService {
  private http = inject(HttpClient);

  // em que etapa o login está (o quadro da página anda conforme isso muda)
  readonly progress = signal<AuthProgress>('idle');
  readonly failedStep = signal<AuthStep | null>(null);

  // stepDelay: tempo mínimo por etapa, só pra animação do quadro dar pra ver
  login(credentials: LoginCredentials, stepDelay = 0) {
    return this.run(
      'login',
      { email: normalizeEmail(credentials.email), password: credentials.password },
      stepDelay,
    );
  }

  register(credentials: RegisterCredentials, stepDelay = 0) {
    return this.run(
      'register',
      {
        name: credentials.name.trim(),
        email: normalizeEmail(credentials.email),
        password: credentials.password,
      },
      stepDelay,
    );
  }

  reset() {
    this.progress.set('idle');
    this.failedStep.set(null);
  }

  private async run(purpose: AuthPurpose, body: Record<string, string>, stepDelay: number) {
    this.failedStep.set(null);

    try {
      this.progress.set('send');
      if (stepDelay) await wait(stepDelay);

      // POST /api/auth/login (ou /register). withCredentials deixa o navegador
      // guardar o cookie de sessão que vem na resposta.
      await firstValueFrom(
        this.http.post<void>(`${AUTH_API}/${purpose}`, body, { withCredentials: true }),
      );

      this.progress.set('session');
      if (stepDelay) await wait(stepDelay);

      this.progress.set('done');
    } catch (error) {
      this.failedStep.set('send');
      throw toAuthError(error, purpose);
    }
  }
}

// "Ana@Email.com " e "ana@email.com" são o mesmo e-mail
function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

// transforma o erro técnico (código HTTP) numa mensagem pra pessoa
function toAuthError(error: unknown, purpose: AuthPurpose): AuthError {
  if (error instanceof HttpErrorResponse) {
    // 0 = nem chegou no servidor; 5xx = o servidor quebrou
    if (error.status === 0 || error.status >= 500) return new AuthError(MESSAGES.unavailable);
    // 429 = "Too Many Requests": o servidor está barrando tentativas demais
    if (error.status === 429) return new AuthError(MESSAGES.throttled);
    if (error.status === 400 || error.status === 401 || error.status === 409) {
      return new AuthError(purpose === 'login' ? MESSAGES.credentials : MESSAGES.register);
    }
  }

  return new AuthError(MESSAGES.unknown);
}
