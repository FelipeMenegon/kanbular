import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { AccountService, publicNameOf } from '../../../shared/services/account.service';
import { AuthService } from '../../../shared/services/auth.service';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import {
  KnownAccount,
  KnownAccountsService,
} from '../../../shared/services/known-accounts.service';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';

// Menu que desce ao clicar no avatar do header. "Trocar conta" abre, logo
// abaixo, as contas que já entraram neste navegador (KnownAccountsService);
// "Gerenciar conta" leva pra aba de mesmo nome em Configurações.
@Component({
  selector: 'app-account-menu',
  imports: [Avatar, RouterLink, TranslatePipe],
  styleUrl: './account-menu.scss',
  templateUrl: './account-menu.html',
  host: {
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(document:keydown.escape)': 'close(true)',
  },
})
export class AccountMenu {
  readonly account = inject(AccountService);
  readonly known = inject(KnownAccountsService);
  private auth = inject(AuthService);
  private collab = inject(CollaborationService);
  private router = inject(Router);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  private trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private panel = viewChild<ElementRef<HTMLElement>>('panel');

  readonly open = signal(false);

  // "Trocar conta" aberto: mostra as outras contas logo abaixo
  readonly switching = signal(false);

  // as contas lembradas, menos a que está logada agora
  readonly otherAccounts = computed(() => {
    const email = this.account.account().email;
    return this.known.accounts().filter((a) => a.email !== email);
  });

  toggle() {
    if (this.open()) {
      this.close();
      return;
    }

    this.open.set(true);
    // foco no primeiro item pra dar pra navegar pelo teclado logo de cara
    setTimeout(() => this.items()[0]?.focus());
  }

  close(restoreFocus = false) {
    if (!this.open()) return;
    this.open.set(false);
    this.switching.set(false);
    if (restoreFocus) this.trigger().nativeElement.focus();
  }

  toggleSwitching() {
    this.switching.update((on) => !on);
  }

  // Liga o "Lembrar contas" (o consentimento é este clique). O botão some da
  // lista, então o foco volta pro "Trocar conta" pra não se perder.
  rememberAccounts() {
    this.known.setRemember(true);
    this.items()[0]?.focus();
  }

  nameOf(account: KnownAccount) {
    return publicNameOf(account) || account.email;
  }

  // Trocar de conta = sair desta e entrar na outra com a senha dela.
  // email: já vem preenchido no login; null = "Entrar com outra conta"
  // abre a janela "Colaboradores" (fica no menu-bar, junto da do QR code)
  openCollaborators() {
    this.close();
    this.collab.openList();
  }

  async switchTo(email: string | null) {
    this.close();
    await this.auth.logout();
    await this.router.navigate(['/login'], { queryParams: email ? { email } : {} });
  }

  // apaga o cookie no servidor e volta pra tela de login
  async logout() {
    this.close();
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }

  onDocumentPointerDown(event: PointerEvent) {
    if (!this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  // setas, Home e End andam pelos itens; Tab fecha e segue o fluxo normal
  onMenuKeydown(event: KeyboardEvent) {
    if (event.key === 'Tab') {
      this.close();
      return;
    }

    const items = this.items();
    const current = items.indexOf(document.activeElement as HTMLElement);
    const last = items.length - 1;

    const next: Record<string, number> = {
      ArrowDown: current >= last ? 0 : current + 1,
      ArrowUp: current <= 0 ? last : current - 1,
      Home: 0,
      End: last,
    };

    if (event.key in next) {
      event.preventDefault();
      items[next[event.key]]?.focus();
    }
  }

  private items(): HTMLElement[] {
    const panel = this.panel()?.nativeElement;
    if (!panel) return [];
    // fora os itens do "Trocar conta" fechado (inert)
    return Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"]')).filter(
      (item) => !item.closest('[inert]'),
    );
  }
}
