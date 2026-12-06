import { Component, computed, input } from '@angular/core';
import { Account, initialsOf } from '../../services/account.service';

// Foto do perfil; sem foto, as iniciais sobre a cor escolhida; sem nome, um ícone.
// Usado no header, em Configurações > Conta e na prévia do app.
@Component({
  selector: 'app-avatar',
  template: `
    @if (account().photo; as photo) {
      <img [src]="photo" alt="" />
    } @else if (initials()) {
      <span class="initials">{{ initials() }}</span>
    } @else {
      <span class="material-symbols-outlined" aria-hidden="true">person</span>
    }
  `,
  host: {
    class: 'project-cover',
    '[attr.data-color]': 'account().color',
    '[style.--size]': 'size() + "px"',
    '[class.empty]': '!account().photo && !initials()',
  },
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      flex-shrink: 0;

      width: var(--size);
      height: var(--size);
      overflow: hidden;

      font-size: calc(var(--size) * 0.38);
      font-weight: 600;
      letter-spacing: 0.02em;
      line-height: 1;
      border-radius: 50%;
    }

    // sem nome: o fundo neutro de antes, com o ícone de pessoa
    :host(.empty) {
      color: var(--text-on-accent);
      background: var(--avatar);
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .material-symbols-outlined {
      font-size: calc(var(--size) * 0.55);
    }
  `,
})
export class Avatar {
  readonly account = input.required<Pick<Account, 'name' | 'color' | 'photo'>>();
  readonly size = input(40);

  readonly initials = computed(() => initialsOf(this.account().name));
}
