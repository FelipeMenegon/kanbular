import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { PROJECT_COLORS, ProjectColor } from '../models/project';
import { AuthService, SessionUser } from './auth.service';
import { ToastService } from './toast.service';

// Perfil de quem está logado:
// - nome completo, nome público, pronomes, cargo e e-mail vêm da sessão (a
//   API, no /me). Mudar algum deles salva na API.
// - cor e foto ainda ficam só neste navegador, guardadas por usuário
//   ("kanbular-account-7"), pra duas pessoas no mesmo navegador não se misturarem.
const STORAGE_KEY = 'kanbular-account';
const storageKey = (userId: number) => `${STORAGE_KEY}-${userId}`;

export interface Account {
  name: string; // nome completo
  displayName: string; // nome público ('' = primeiro nome, ver publicNameOf)
  pronouns: string;
  email: string;
  role: string; // cargo/função, aparece embaixo do nome
  color: ProjectColor; // fundo do avatar com as iniciais
  photo: string | null; // data URL já reduzida (ver AccountSettings)
}

export const EMPTY_ACCOUNT: Account = {
  name: '',
  displayName: '',
  pronouns: '',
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

// como a pessoa aparece pros outros: o nome público ou, sem ele, o primeiro nome
export function publicNameOf(account: Pick<Account, 'name' | 'displayName'>) {
  return account.displayName.trim() || account.name.trim().split(/\s+/)[0] || '';
}

@Injectable({
  providedIn: 'root',
})
export class AccountService {
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly account = signal<Account>(EMPTY_ACCOUNT);

  readonly initials = computed(() => initialsOf(this.account().name));
  readonly publicName = computed(() => publicNameOf(this.account()));

  constructor() {
    // entrou, saiu ou mudou algo: o perfil acompanha a sessão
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
      displayName: account.displayName.trim(),
      pronouns: account.pronouns.trim(),
      email: user.email, // o e-mail muda em Gerenciar conta, com a senha
      role: account.role.trim(),
    };
    this.account.set(clean);

    try {
      // o resto não vai pro navegador: quem guarda é a API
      const { color, photo } = clean;
      localStorage.setItem(storageKey(user.id), JSON.stringify({ color, photo }));
    } catch {
      // storage cheio ou bloqueado: o perfil só vale até fechar a aba
    }

    const profile = {
      name: clean.name,
      displayName: clean.displayName,
      pronouns: clean.pronouns,
      jobTitle: clean.role,
    };
    const changed =
      profile.name !== user.name ||
      profile.displayName !== user.displayName ||
      profile.pronouns !== user.pronouns ||
      profile.jobTitle !== user.jobTitle;

    if (changed) {
      this.auth.updateProfile(profile).catch(() => {
        this.toast.error('Não foi possível salvar seus dados. Tente de novo.');
        // volta pro que a API tem
        this.account.set(this.fromSession(user));
      });
    }
  }

  // conta excluída: apaga a cor e a foto que ficavam neste navegador
  forgetSaved(userId: number) {
    try {
      localStorage.removeItem(storageKey(userId));
    } catch {
      // storage bloqueado: não tinha nada guardado
    }
  }

  private fromSession(user: SessionUser): Account {
    const saved = this.saved(user.id);
    return {
      ...saved,
      name: user.name,
      displayName: user.displayName ?? '',
      pronouns: user.pronouns ?? '',
      email: user.email,
      // o cargo morava no navegador antes de ir pra API: até salvar de novo,
      // mostra o antigo se a API ainda não tiver um
      role: user.jobTitle || saved.role,
    };
  }

  // cor e foto salvas neste navegador. Na primeira vez, aproveita o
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
        ...EMPTY_ACCOUNT,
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
