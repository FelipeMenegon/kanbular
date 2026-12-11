import { Component, computed, inject, signal } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { CollabPerson, withAvatar } from '../../../../shared/models/collaboration';
import { CollaborationService } from '../../../../shared/services/collaboration.service';

// Aba Colaboradores: quem já colabora com você (com o botão de desfazer) e os
// pedidos que ainda esperam resposta. Tudo aqui salva na hora, fora do rascunho.
@Component({
  selector: 'app-collaborator-settings',
  imports: [Avatar],
  templateUrl: './collaborator-settings.html',
  styleUrl: './collaborator-settings.scss',
})
export class CollaboratorSettings {
  readonly collab = inject(CollaborationService);

  readonly collaborators = computed(() => this.collab.collaborators().map(withAvatar));
  readonly received = computed(() => this.collab.received().map(withAvatar));
  readonly sent = computed(() => this.collab.sent().map(withAvatar));

  // a linha que está perguntando "Remover fulano?" (id do pedido) e a que está apagando agora
  readonly confirming = signal<number | null>(null);
  readonly removing = signal<number | null>(null);

  private dateFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

  constructor() {
    // abriu a aba: pega a lista mais nova (alguém pode ter aceitado agora há pouco)
    this.collab.load();
  }

  askRemove(person: CollabPerson) {
    this.confirming.set(person.requestId);
  }

  cancelRemove() {
    this.confirming.set(null);
  }

  async remove(person: CollabPerson, message: string) {
    if (this.removing() !== null) return;

    this.removing.set(person.requestId);
    await this.collab.remove(person, message);
    this.removing.set(null);
    this.confirming.set(null);
  }

  formatDate(iso: string) {
    return this.dateFormat.format(new Date(iso));
  }
}
