import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CookieChoice, CookieConsentService } from '../../../shared/services/cookie-consent.service';
import { KnownAccountsService } from '../../../shared/services/known-accounts.service';

// Aviso de cookies (LGPD): aparece até a pessoa responder, em todas as telas.
// "Só essenciais" desliga o "Lembrar contas"; "Aceitar" liga. Dá pra mudar
// depois em Configurações > Gerenciar conta > Cookies e armazenamento.
@Component({
  selector: 'app-cookie-banner',
  imports: [RouterLink],
  templateUrl: './cookie-banner.html',
  styleUrl: './cookie-banner.scss',
})
export class CookieBanner {
  private consent = inject(CookieConsentService);
  private knownAccounts = inject(KnownAccountsService);

  protected readonly open = computed(() => this.consent.choice() === null);

  protected choose(choice: CookieChoice) {
    this.consent.choose(choice);
    this.knownAccounts.setRemember(choice === 'all');
  }
}
