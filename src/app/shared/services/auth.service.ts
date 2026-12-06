import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AUTH_API, SERVER_SIGNING_KEY } from '../config/auth.config';
import {
  AuthCryptoError,
  AuthPurpose,
  SealedCredentials,
  ServerHandshake,
  encapsulate,
  sealCredentials,
  verifyHandshake,
} from '../crypto/pq-envelope';

// Etapas do login, na ordem. A página mostra cada uma como um card no quadro.
export const AUTH_STEPS = ['verify', 'exchange', 'seal', 'session'] as const;
export type AuthStep = (typeof AUTH_STEPS)[number];

export type AuthProgress = AuthStep | 'idle' | 'done';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials extends LoginCredentials {
  name: string;
}

// Mensagens genéricas de propósito: não dizem se o e-mail existe.
const MESSAGES = {
  unavailable: 'O servidor de autenticação não está disponível agora. Nada foi enviado.',
  untrusted:
    'Não foi possível confirmar a identidade do servidor. Por segurança, nada foi enviado.',
  expired: 'A conexão segura expirou. Tente de novo.',
  credentials: 'E-mail ou senha incorretos.',
  register: 'Não foi possível criar a conta com esses dados.',
  throttled: 'Muitas tentativas seguidas. Espere um pouco e tente de novo.',
  unknown: 'Algo deu errado. Tente de novo.',
};

export class AuthError extends Error {
  constructor(
    message: string,
    readonly step: AuthStep,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Service()
export class AuthService {
  private http = inject(HttpClient);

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
    let step: AuthStep = 'verify';

    const enter = async (next: AuthStep) => {
      step = next;
      this.progress.set(next);
      if (stepDelay) await wait(stepDelay);
    };

    try {
      await enter('verify');
      if (!SERVER_SIGNING_KEY) throw new AuthError(MESSAGES.unavailable, 'verify');
      const handshake = await firstValueFrom(
        this.http.get<ServerHandshake>(`${AUTH_API}/handshake`, { withCredentials: true }),
      );
      const kemPublicKey = verifyHandshake(handshake, SERVER_SIGNING_KEY);

      await enter('exchange');
      const encapsulation = encapsulate(kemPublicKey);

      await enter('seal');
      const sealed = await sealCredentials(handshake.id, encapsulation, purpose, body);

      await enter('session');
      // a resposta traz só o cookie de sessão HttpOnly; nenhum token pro JS
      await firstValueFrom(
        this.http.post<void>(`${AUTH_API}/${purpose}`, sealed satisfies SealedCredentials, {
          withCredentials: true,
        }),
      );

      this.progress.set('done');
    } catch (error) {
      const failure = toAuthError(error, step, purpose);
      this.failedStep.set(failure.step);
      throw failure;
    }
  }
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function toAuthError(error: unknown, step: AuthStep, purpose: AuthPurpose): AuthError {
  if (error instanceof AuthError) return error;

  if (error instanceof AuthCryptoError) {
    if (error.reason === 'missing-server-key') return new AuthError(MESSAGES.unavailable, 'verify');
    if (error.reason === 'expired-handshake') return new AuthError(MESSAGES.expired, 'verify');
    return new AuthError(MESSAGES.untrusted, 'verify');
  }

  if (error instanceof HttpErrorResponse) {
    if (error.status === 0 || error.status >= 500) return new AuthError(MESSAGES.unavailable, step);
    if (error.status === 429) return new AuthError(MESSAGES.throttled, step);
    if (error.status === 401 || error.status === 400 || error.status === 409) {
      return new AuthError(purpose === 'login' ? MESSAGES.credentials : MESSAGES.register, step);
    }
  }

  return new AuthError(MESSAGES.unknown, step);
}
