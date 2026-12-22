import { Component, computed, inject, signal } from '@angular/core';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { CollabPerson, withAvatar } from '../../../shared/models/collaboration';
import { CollaborationService } from '../../../shared/services/collaboration.service';

// Janela "Colaboradores" (menu do perfil): quem já colabora com você, com o
// botão de desfazer, e os pedidos que ainda esperam resposta.
@Component({
  selector: 'app-collaborators-modal',
  imports: [Avatar],
  templateUrl: './collaborators-modal.html',
  styleUrl: './collaborators-modal.scss',
  host: {
    '(document:keydown.escape)': 'close()',
  },
})
export class CollaboratorsModal {
  readonly collab = inject(CollaborationService);

  readonly collaborators = computed(() => this.collab.collaborators().map(withAvatar));
  readonly received = computed(() => this.collab.received().map(withAvatar));
  readonly sent = computed(() => this.collab.sent().map(withAvatar));

  // a linha que está perguntando "Remover fulano?" (id do pedido) e a que está apagando agora
  readonly confirming = signal<number | null>(null);
  readonly removing = signal<number | null>(null);

  // a pessoa com os projetos em comum abertos (uma por vez, pra lista não crescer demais)
  readonly expanded = signal<number | null>(null);

  private dateFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

  async remove(person: CollabPerson, message: string) {
    if (this.removing() !== null) return;

    this.removing.set(person.requestId);
    await this.collab.remove(person, message);
    this.removing.set(null);
    this.confirming.set(null);
  }

  toggleProjects(person: CollabPerson) {
    this.expanded.update((id) => (id === person.requestId ? null : person.requestId));
  }

  // troca esta janela pela do QR code
  showCode() {
    this.close();
    this.collab.openCode();
  }

  formatDate(iso: string) {
    return this.dateFormat.format(new Date(iso));
  }

  close() {
    this.collab.closeList();
  }
}
