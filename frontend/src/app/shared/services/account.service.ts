import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { PROJECT_COLORS, ProjectColor } from '../models/project';
import { AuthService, ProfileUpdate, SessionUser, accountErrorMessage } from './auth.service';
import { ToastService } from './toast.service';

// Perfil de quem está logado. Vem da sessão (a API, no /me) e volta pra API ao
// salvar: é dela que os outros recebem a mesma foto, cor e iniciais (PersonAvatar).
//
// A cor e a foto já moraram só no navegador, nestas chaves (a segunda, de antes
// do login): na primeira entrada, sobem pra API e saem daqui.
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
      untracked(() => {
        this.account.set(user ? fromSession(user) : EMPTY_ACCOUNT);
        // '' = a API guarda o avatar, mas ainda não tem o desta pessoa
        if (user?.avatarColor === '') this.uploadLegacy(user);
      });
    });
  }

  // false = a API recusou (o motivo já apareceu na tela)
  async save(account: Account): Promise<boolean> {
    const user = this.auth.user();
    if (!user) return false;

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
      await this.auth.updateProfile(changesOf(clean, user));
      return true;
    } catch (error) {
      this.toast.error(accountErrorMessage(error));
      // volta pro que a API tem
      this.account.set(fromSession(user));
      return false;
    }
  }

  // conta excluída: apaga o que tiver sobrado neste navegador
  forgetSaved(userId: number) {
    try {
      localStorage.removeItem(storageKey(userId));
    } catch {
      // storage bloqueado: não tinha nada guardado
    }
  }

  // a API ainda não tem o avatar: manda o que estava guardado neste navegador.
  // Se falhar, tenta de novo na próxima entrada (nada foi apagado)
  private async uploadLegacy(user: SessionUser) {
    const saved = readLegacy(user.id);
    if (!saved) return;

    const account = { ...fromSession(user), color: saved.color, photo: saved.photo };
    account.role ||= saved.role;
    this.account.set(account);

    try {
      await this.auth.updateProfile(changesOf(account, user));
      // só apaga daqui com a certeza de que a API guardou
      const saved = this.auth.user();
      if (saved?.avatarColor !== account.color || (saved.photo ?? null) !== account.photo) return;
      localStorage.removeItem(storageKey(user.id));
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // sem aviso: a pessoa não pediu nada, e o avatar dela continua na tela
    }
  }
}

function fromSession(user: SessionUser): Account {
  return {
    name: user.name,
    displayName: user.displayName ?? '',
    pronouns: user.pronouns ?? '',
    email: user.email,
    role: user.jobTitle ?? '',
    color: colorOr(user.avatarColor),
    photo: user.photo ?? null,
  };
}

// o que vai no PUT. A foto só vai quando mudou ('' = tirar), pra não subir de novo à toa
function changesOf(account: Account, user: SessionUser): ProfileUpdate {
  return {
    name: account.name,
    displayName: account.displayName,
    pronouns: account.pronouns,
    jobTitle: account.role,
    avatarColor: account.color,
    ...(account.photo !== (user.photo ?? null) && { photo: account.photo ?? '' }),
  };
}

function colorOr(value: unknown): ProjectColor {
  return PROJECT_COLORS.find((c) => c.value === value)?.value ?? EMPTY_ACCOUNT.color;
}

// cor, foto e cargo de quando ficavam só no navegador; null = não tem nada
function readLegacy(userId: number): Pick<Account, 'color' | 'photo' | 'role'> | null {
  try {
    const raw: unknown = JSON.parse(
      localStorage.getItem(storageKey(userId)) ?? localStorage.getItem(STORAGE_KEY) ?? 'null',
    );
    if (!raw || typeof raw !== 'object') return null;

    const { role, color, photo } = raw as Partial<Account>;
    return {
      role: typeof role === 'string' ? role : '',
      color: colorOr(color),
      photo: typeof photo === 'string' && photo.startsWith('data:image/') ? photo : null,
    };
  } catch {
    return null;
  }
}
