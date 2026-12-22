import { Component, computed, input, signal } from '@angular/core';
import { PersonAvatar } from '../../models/project';
import { Account, initialsOf } from '../../services/account.service';

// Foto do perfil; sem foto, as iniciais sobre a cor escolhida; sem nome, um ícone.
// Serve pra mim (o Account, com o nome) e pros outros (o avatar que a API manda,
// já com as iniciais): nos dois casos sai a mesma imagem.
@Component({
  selector: 'app-avatar',
  template: `
    @if (photo(); as photo) {
      <img [src]="photo" alt="" (error)="broken.set(photo)" />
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
    '[class.empty]': '!photo() && !initials()',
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
  readonly account = input.required<Pick<Account, 'name' | 'color' | 'photo'> | PersonAvatar>();
  readonly size = input(40);

  // a foto que não abriu (a pessoa trocou por outra, caiu a internet): mostra as iniciais
  readonly broken = signal<string | null>(null);
  readonly photo = computed(() => {
    const { photo } = this.account();
    return photo === this.broken() ? null : photo;
  });

  readonly initials = computed(() => {
    const account = this.account();
    return 'initials' in account ? account.initials : initialsOf(account.name);
  });
}
