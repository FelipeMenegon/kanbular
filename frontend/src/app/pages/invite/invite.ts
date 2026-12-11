import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Avatar } from '../../shared/components/avatar/avatar';
import { formatCode, normalizeCode } from '../../shared/models/collaboration';
import { CollaborationService } from '../../shared/services/collaboration.service';

// em que pé está a tela
type InviteState =
  | { step: 'loading' }
  | { step: 'ready'; name: string }
  | { step: 'done'; name: string; accepted: boolean }
  | { step: 'error'; message: string };

// Página que o QR code (ou o link do convite) abre: /invite/7X3Q9MKA.
// Mostra de quem é o código e só envia a solicitação quando a pessoa clica,
// pra ninguém mandar um pedido sem querer só por abrir um link.
@Component({
  selector: 'app-invite',
  imports: [Avatar],
  templateUrl: './invite.html',
  styleUrl: './invite.scss',
})
export class Invite implements OnInit {
  private collab = inject(CollaborationService);
  private router = inject(Router);

  readonly code = normalizeCode(inject(ActivatedRoute).snapshot.paramMap.get('code') ?? '');
  readonly shownCode = formatCode(this.code);

  readonly state = signal<InviteState>({ step: 'loading' });
  readonly sending = signal(false);

  async ngOnInit() {
    try {
      const { name } = await this.collab.invite(this.code);
      this.state.set({ step: 'ready', name });
    } catch (error) {
      this.state.set({ step: 'error', message: (error as Error).message });
    }
  }

  async send() {
    this.sending.set(true);
    const result = await this.collab.send(this.code);
    this.sending.set(false);

    if (result) this.state.set({ step: 'done', ...result });
  }

  avatarOf(name: string) {
    return { name, color: 'purple' as const, photo: null };
  }

  leave() {
    this.router.navigateByUrl('/my-projects');
  }
}
