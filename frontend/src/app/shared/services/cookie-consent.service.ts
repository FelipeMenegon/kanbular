import { Service, signal } from '@angular/core';

// Resposta do aviso de cookies (LGPD). Os essenciais (sessão, login com Google,
// preferências) funcionam sem ela; o opcional ("Lembrar contas") só grava algo
// depois que a pessoa responde (ver KnownAccountsService).
export type CookieChoice = 'all' | 'essential';

const CONSENT_KEY = 'kanbular-cookie-consent';

@Service()
export class CookieConsentService {
  // null = ainda não respondeu: o aviso aparece
  readonly choice = signal<CookieChoice | null>(readChoice());

  choose(choice: CookieChoice) {
    this.choice.set(choice);
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // storage bloqueado: vale só até fechar a aba
    }
  }
}

function readChoice(): CookieChoice | null {
  try {
    const saved = localStorage.getItem(CONSENT_KEY);
    return saved === 'all' || saved === 'essential' ? saved : null;
  } catch {
    return null;
  }
}
