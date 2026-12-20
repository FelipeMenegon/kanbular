import { Service, effect, inject, signal, untracked } from '@angular/core';
import { PROJECT_COLORS, ProjectColor } from '../models/project';
import { AccountService } from './account.service';
import { AuthService } from './auth.service';
import { CookieConsentService } from './cookie-consent.service';

// Contas que já entraram neste navegador, pro "Trocar conta" do menu do avatar.
// Guarda só o que aparece na lista (nome, e-mail, cor e foto): nunca senha nem
// sessão. Trocar de conta = sair desta e entrar na outra com a senha dela.
//
// É opcional (LGPD): só grava depois que a pessoa responde o aviso de cookies,
// e em Gerenciar conta > Cookies e armazenamento dá pra desligar (apaga a lista).
const ACCOUNTS_KEY = 'kanbular-known-accounts';
const REMEMBER_KEY = 'kanbular-remember-accounts';

// mais que isso, a mais antiga sai da lista
const MAX_ACCOUNTS = 5;

export interface KnownAccount {
  id: number;
  name: string;
  displayName: string;
  email: string;
  color: ProjectColor;
  photo: string | null;
}

@Service()
export class KnownAccountsService {
  private auth = inject(AuthService);
  private profile = inject(AccountService);
  private consent = inject(CookieConsentService);

  // ligado por padrão; "false" no storage = a pessoa desligou
  readonly remember = signal(read(REMEMBER_KEY) !== 'false');

  // a mais recente primeiro
  readonly accounts = signal<KnownAccount[]>(this.load());

  constructor() {
    // entrou (ou mudou nome, foto, e-mail): atualiza a conta na lista
    effect(() => {
      const user = this.auth.user();
      const account = this.profile.account();
      // e-mail diferente = o perfil ainda é o da conta anterior (atualiza já já)
      if (!user || !this.remember() || account.email !== user.email) return;
      // ainda não respondeu o aviso de cookies: não guarda nada opcional
      if (this.consent.choice() === null) return;

      untracked(() =>
        this.put({
          id: user.id,
          name: account.name,
          displayName: account.displayName,
          email: account.email,
          color: account.color,
          photo: account.photo,
        }),
      );
    });
  }

  setRemember(on: boolean) {
    // mexer no "Lembrar contas" já é uma resposta: o aviso de cookies some
    if (this.consent.choice() === null) this.consent.choose(on ? 'all' : 'essential');
    this.remember.set(on);
    write(REMEMBER_KEY, on ? null : 'false');
    if (!on) this.clear();
  }

  forget(id: number) {
    this.save(this.accounts().filter((a) => a.id !== id));
  }

  clear() {
    this.save([]);
  }

  private put(account: KnownAccount) {
    const current = this.accounts();
    const index = current.findIndex((a) => a.id === account.id);

    // a mesma conta, sem mudança: não regrava o storage à toa
    if (index === 0 && JSON.stringify(current[0]) === JSON.stringify(account)) return;

    const others = current.filter((a) => a.id !== account.id);
    this.save([account, ...others].slice(0, MAX_ACCOUNTS));
  }

  private save(accounts: KnownAccount[]) {
    this.accounts.set(accounts);
    write(ACCOUNTS_KEY, accounts.length ? JSON.stringify(accounts) : null);
  }

  private load(): KnownAccount[] {
    if (!this.remember()) return [];
    try {
      const raw: unknown = JSON.parse(read(ACCOUNTS_KEY) ?? '[]');
      if (!Array.isArray(raw)) return [];
      return raw.filter(isKnownAccount).slice(0, MAX_ACCOUNTS);
    } catch {
      return [];
    }
  }
}

// o storage pode ter sido mexido à mão: só aceita o formato certo
function isKnownAccount(value: unknown): value is KnownAccount {
  if (!value || typeof value !== 'object') return false;
  const a = value as Record<string, unknown>;
  return (
    typeof a['id'] === 'number' &&
    typeof a['name'] === 'string' &&
    typeof a['displayName'] === 'string' &&
    typeof a['email'] === 'string' &&
    PROJECT_COLORS.some((c) => c.value === a['color']) &&
    (a['photo'] === null ||
      (typeof a['photo'] === 'string' && a['photo'].startsWith('data:image/')))
  );
}

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// null = apaga a chave
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // storage cheio ou bloqueado: a lista só vale até fechar a aba
  }
}
