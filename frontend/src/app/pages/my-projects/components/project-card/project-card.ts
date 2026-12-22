import { Component, computed, input, output, signal } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { CollabPersonView } from '../../../../shared/models/collaboration';
import { Project } from '../../../../shared/models/project';

// quantos rostinhos cabem no canto do card; o resto vira "+N"
const FACE_LIMIT = 3;

// Quadro na grade de "Meus Projetos": capa colorida com o nome, estrela de
// favorito e lixeira (que pede confirmação no próprio card). Projeto
// compartilhado mostra embaixo quem participa; clicar ali abre os detalhes.
@Component({
  selector: 'app-project-card',
  imports: [Avatar],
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
  readonly project = input.required<Project>();
  readonly active = input(false);
  readonly members = input<CollabPersonView[]>([]); // colaboradores que estão no projeto

  // no card só cabe uma letra por rostinho: usa o primeiro nome
  readonly faces = computed(() =>
    this.members()
      .slice(0, FACE_LIMIT)
      .map((person) => ({
        requestId: person.requestId,
        avatar: { ...person.avatar, name: person.name.trim().split(/\s+/)[0] },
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
  readonly removed = output<void>();
  readonly membersOpened = output<void>();

  readonly confirming = signal(false);
}
