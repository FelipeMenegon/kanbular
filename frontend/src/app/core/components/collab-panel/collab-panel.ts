import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { CollabPerson, COLLAB_CODE_LENGTH, normalizeCode } from '../../../shared/models/collaboration';
import { PROJECT_COLORS } from '../../../shared/models/project';
import { CollaborationService } from '../../../shared/services/collaboration.service';

// quantos rostinhos aparecem na fileira de colaboradores
const AVATAR_LIMIT = 4;

// Bloco "Adicione um colaborador / ou / Gere um código" na barra lateral,
// com os pedidos que chegaram (Aceitar/Recusar) logo acima.
@Component({
  selector: 'app-collab-panel',
  imports: [Avatar],
  templateUrl: './collab-panel.html',
  styleUrl: './collab-panel.scss',
  host: {
    '[class.collapsed]': 'collapsed()',
  },
})
export class CollabPanel {
  readonly collab = inject(CollaborationService);

  // menu recolhido: o painel vira um botão só, que abre o menu
  readonly collapsed = input(false);
  readonly expand = output<void>();

  readonly code = signal('');
  readonly sending = signal(false);
  readonly invalid = signal(false);

  // cada pessoa ganha uma cor fixa (pelo id), pra não mudar a cada visita
  readonly received = computed(() => this.collab.received().map((p) => withAvatar(p)));
  readonly collaborators = computed(() => this.collab.collaborators().map((p) => withAvatar(p)));
  readonly shownCollaborators = computed(() => this.collaborators().slice(0, AVATAR_LIMIT));
  readonly collaboratorNames = computed(() =>
    this.collaborators()
      .map((p) => p.name)
      .join(', '),
  );

  onInput(value: string) {
    this.code.set(value);
    this.invalid.set(false);
  }

  async send(event: Event) {
    event.preventDefault();
    if (this.sending()) return;

    // conferência rápida antes de gastar uma tentativa na API
    if (normalizeCode(this.code()).length !== COLLAB_CODE_LENGTH) {
      this.invalid.set(true);
      return;
    }

    this.sending.set(true);
    const result = await this.collab.send(this.code());
    this.sending.set(false);

    if (result) this.code.set('');
    else this.invalid.set(true);
  }

  refuse(person: CollabPerson) {
    this.collab.remove(person, `Solicitação de ${person.name} recusada.`);
  }
}

function withAvatar(person: CollabPerson) {
  const color = PROJECT_COLORS[person.userId % PROJECT_COLORS.length].value;
  return { ...person, avatar: { name: person.name, color, photo: null } };
}
