import { Service, effect, inject, signal, untracked } from '@angular/core';
import { PROJECT_COLORS, ProjectColor } from '../models/project';
import { AccountService } from './account.service';
import { AuthService } from './auth.service';

// Contas que já entraram neste navegador, pro "Trocar conta" do menu do avatar.
// Guarda só o que aparece na lista (nome, e-mail, cor e foto): nunca senha nem
// sessão. Trocar de conta = sair desta e entrar na outra com a senha dela.
//
// É opcional (LGPD) e começa desligado: só grava depois que a pessoa liga, no
// "Trocar conta" ou em Gerenciar conta > Cookies e armazenamento. É esse clique
// que vale como consentimento. Desligar apaga a lista.
const ACCOUNTS_KEY = 'kanbular-known-accounts';
const REMEMBER_KEY = 'kanbular-remember-accounts';

// resposta do antigo aviso de cookies, que não existe mais (ver readRemember)
const LEGACY_CONSENT_KEY = 'kanbular-cookie-consent';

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

  // desligado por padrão; "true" no storage = a pessoa ligou
  readonly remember = signal(readRemember());

  // a mais recente primeiro
  readonly accounts = signal<KnownAccount[]>(this.load());

  constructor() {
    // desligado = não sobra nenhuma lista antiga guardada no navegador
    if (!this.remember()) write(ACCOUNTS_KEY, null);

    // entrou (ou mudou nome, foto, e-mail): atualiza a conta na lista
    effect(() => {
      const user = this.auth.user();
      const account = this.profile.account();
      // e-mail diferente = o perfil ainda é o da conta anterior (atualiza já já)
      if (!user || !this.remember() || account.email !== user.email) return;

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
    this.remember.set(on);
    write(REMEMBER_KEY, on ? 'true' : null);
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

// Antes era ligado por padrão e dependia do aviso de cookies: quem respondeu o
// aviso e não tinha "false" aqui estava com a lista ligada, e continua assim.
function readRemember() {
  const saved = read(REMEMBER_KEY);
  const on = saved === 'true' || (saved === null && read(LEGACY_CONSENT_KEY) !== null);

  write(REMEMBER_KEY, on ? 'true' : null);
  write(LEGACY_CONSENT_KEY, null);
  return on;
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
