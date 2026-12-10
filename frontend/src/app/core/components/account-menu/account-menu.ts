import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { AccountService } from '../../../shared/services/account.service';
import { AuthService } from '../../../shared/services/auth.service';

// Menu que desce ao clicar no avatar do header. Trocar conta e gerenciar conta
// ainda não existem: ficam visíveis, mas marcados como "Em breve" e sem ação.
@Component({
  selector: 'app-account-menu',
  imports: [Avatar, RouterLink],
  styleUrl: './account-menu.scss',
  templateUrl: './account-menu.html',
  host: {
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(document:keydown.escape)': 'close(true)',
  },
})
export class AccountMenu {
  readonly account = inject(AccountService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  private trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private panel = viewChild<ElementRef<HTMLElement>>('panel');

  readonly open = signal(false);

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
    if (restoreFocus) this.trigger().nativeElement.focus();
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
    return panel ? Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"]')) : [];
  }
}
