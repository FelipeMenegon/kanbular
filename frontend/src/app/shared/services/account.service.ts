import { Injectable, computed, signal } from '@angular/core';
import { PROJECT_COLORS, ProjectColor } from '../models/project';

// Perfil local: enquanto o app não tem login, nome, e-mail e foto ficam só
// neste navegador. Quando tiver autenticação, isso passa a vir da sessão.
const STORAGE_KEY = 'kanbular-account';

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
  readonly account = signal<Account>(this.saved());

  readonly initials = computed(() => initialsOf(this.account().name));

  save(account: Account) {
    const clean: Account = {
      ...account,
      name: account.name.trim(),
      email: account.email.trim(),
      role: account.role.trim(),
    };
    this.account.set(clean);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // storage cheio ou bloqueado: o perfil só vale até fechar a aba
    }
  }

  private saved(): Account {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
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
