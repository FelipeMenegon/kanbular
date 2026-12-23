import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { Project } from '../../../../shared/models/project';
import { AuthService } from '../../../../shared/services/auth.service';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';

// quantos rostinhos cabem no canto do card; o resto vira "+N"
const FACE_LIMIT = 3;

// Quadro na grade de "Meus Projetos": capa colorida com o nome, estrela de
// favorito e lixeira (que pede confirmação no próprio card). Projeto
// compartilhado mostra embaixo quem mais participa; clicar ali abre os detalhes.
// Ainda sem ninguém, no mesmo lugar fica o botão de convidar.
@Component({
  selector: 'app-project-card',
  imports: [Avatar, TranslatePipe],
  styleUrl: './project-card.scss',
  templateUrl: './project-card.html',
  host: {
    class: 'project-cover',
    '[attr.data-color]': 'project().color',
    '[attr.data-style]': 'project().style',
    '[class.main]': 'project().isMain',
    '[class.confirming]': 'confirming()',
    '(keydown.escape)': 'confirming.set(false)',
  },
})
export class ProjectCard {
  private auth = inject(AuthService);

  readonly project = input.required<Project>();
  readonly active = input(false);

  // todo mundo do projeto, menos eu
  readonly members = computed(() => {
    const me = this.auth.user()?.id;
    return this.project().people.filter((person) => person.userId !== me);
  });

  readonly isOwner = computed(() => this.project().role === 'owner');
  readonly canDelete = computed(() => this.isOwner() && !this.project().isMain);

  readonly faces = computed(() =>
    this.members()
      .slice(0, FACE_LIMIT)
      .map((person) => ({
        userId: person.userId,
        avatar: person.avatar,
        sameColor: person.avatar.color === this.project().color && this.project().style !== 'dashed',
      })),
  );
  readonly hiddenCount = computed(() => this.members().length - this.faces().length);
  readonly memberNames = computed(() =>
    this.members()
      .map((p) => p.name)
      .join(', '),
  );

  readonly opened = output<void>();
  readonly favoriteToggled = output<void>();
  readonly edited = output<void>();
  readonly removed = output<void>();
  readonly membersOpened = output<void>();

  readonly confirming = signal(false);
}
