import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { PROJECT_COLORS, ProjectColor } from '../models/project';
import { AuthService, SessionUser } from './auth.service';
import { ToastService } from './toast.service';

// Perfil de quem está logado:
// - nome e e-mail vêm da sessão (a API, no /me). Trocar o nome salva na API.
// - cargo, cor e foto ainda ficam só neste navegador, guardados por usuário
//   ("kanbular-account-7"), pra duas pessoas no mesmo navegador não se misturarem.
const STORAGE_KEY = 'kanbular-account';
const storageKey = (userId: number) => `${STORAGE_KEY}-${userId}`;

export interface Account {
  name: string;
  email: string;
  role: string; // cargo/função, aparece embaixo do nome
  color: ProjectColor; // fundo do avatar com as iniciais
  photo: string | null; // data URL já reduzida (ver AccountSettings)
}

export const EMPTY_ACCOUNT: Account = {
  name: '',
  email: '',
  role: '',
  color: 'purple',
  photo: null,
};

// "Ana Clara Souza" -> "AS"; vazio -> ""
export function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}

@Injectable({
  providedIn: 'root',
})
export class AccountService {
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly account = signal<Account>(EMPTY_ACCOUNT);

  readonly initials = computed(() => initialsOf(this.account().name));

  constructor() {
    // entrou, saiu ou mudou o nome: o perfil acompanha a sessão
    effect(() => {
      const user = this.auth.user();
      untracked(() => this.account.set(user ? this.fromSession(user) : EMPTY_ACCOUNT));
    });
  }

  save(account: Account) {
    const user = this.auth.user();
    if (!user) return;

    const clean: Account = {
      ...account,
      name: account.name.trim(),
      email: user.email, // o e-mail é o do login: não muda por aqui
      role: account.role.trim(),
    };
    this.account.set(clean);

    try {
      // nome e e-mail não vão pro navegador: quem guarda é a API
      const { role, color, photo } = clean;
      localStorage.setItem(storageKey(user.id), JSON.stringify({ role, color, photo }));
    } catch {
      // storage cheio ou bloqueado: o perfil só vale até fechar a aba
    }

    if (clean.name !== user.name) {
      this.auth.updateName(clean.name).catch(() => {
        this.toast.error('Não foi possível salvar o nome. Tente de novo.');
        // volta pro nome que a API tem
        this.account.update((current) => ({ ...current, name: user.name }));
      });
    }
  }

  private fromSession(user: SessionUser): Account {
    return { ...this.saved(user.id), name: user.name, email: user.email };
  }

  // cargo, cor e foto salvos neste navegador. Na primeira vez, aproveita o
  // perfil antigo (de antes do login), que ficava em "kanbular-account".
  private saved(userId: number): Account {
    try {
      const raw: unknown = JSON.parse(
        localStorage.getItem(storageKey(userId)) ?? localStorage.getItem(STORAGE_KEY) ?? 'null',
      );
      if (!raw || typeof raw !== 'object') return EMPTY_ACCOUNT;

      const value = raw as Partial<Account>;
      const text = (v: unknown) => (typeof v === 'string' ? v : '');
      return {
        name: text(value.name),
        email: text(value.email),
        role: text(value.role),
        color: PROJECT_COLORS.find((c) => c.value === value.color)?.value ?? 'purple',
        photo:
          typeof value.photo === 'string' && value.photo.startsWith('data:image/')
            ? value.photo
            : null,
      };
    } catch {
      return EMPTY_ACCOUNT;
    }
  }
}
