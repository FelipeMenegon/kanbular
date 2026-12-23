import { BreakpointObserver } from '@angular/cdk/layout';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { CollabPerson, SharedProject } from '../../../shared/models/collaboration';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { locale, t } from '../../../shared/i18n/translate';

// abaixo disso a janela (560px + respiro) encolhe e o nome do projeto não cabe na linha
const SMALL_SCREEN = '(max-width: 600px)';

// menu "⋯" do lado direito do botão, pra não cobrir as outras pessoas; sem
// espaço ali (celular), abre do lado esquerdo. Igual ao project-members-modal
const MENU_POSITION: ConnectedPosition[] = [
  { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top', offsetX: 6 },
  { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom', offsetX: 6 },
  { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top', offsetX: -6 },
  { originX: 'start', originY: 'bottom', overlayX: 'end', overlayY: 'bottom', offsetX: -6 },
];

// Janela "Colaboradores" (menu do perfil): quem já colabora com você e em quais
// projetos, com o "Remover" no menu "⋯", e os pedidos que ainda esperam resposta.
@Component({
  selector: 'app-collaborators-modal',
  imports: [Avatar, CdkMenu, CdkMenuItem, CdkMenuTrigger, NgTemplateOutlet, TranslatePipe],
  templateUrl: './collaborators-modal.html',
  styleUrl: './collaborators-modal.scss',
  host: {
    '(document:keydown.escape)': 'onEscape($event)',
  },
})
export class CollaboratorsModal {
  readonly collab = inject(CollaborationService);

  readonly menuPosition = MENU_POSITION;

  private screen = toSignal(inject(BreakpointObserver).observe(SMALL_SCREEN));
  readonly small = computed(() => this.screen()?.matches ?? false);

  // quantos projetos em comum aparecem na linha da pessoa; o resto fica no "+N"
  // (no celular só cabe o botão, com o total)
  private visibleLimit = computed(() => (this.small() ? 0 : 1));

  readonly collaborators = this.collab.collaborators;
  readonly received = this.collab.received;
  readonly sent = this.collab.sent;

  // a linha que está perguntando "Remover fulano?" (id do pedido) e a que está apagando agora
  readonly confirming = signal<number | null>(null);
  readonly removing = signal<number | null>(null);

  // a pessoa com o "+N" aberto (uma por vez, pra lista não crescer demais)
  readonly expanded = signal<number | null>(null);

  private cancelButton = viewChild<ElementRef<HTMLElement>>('cancelRemove');

  constructor() {
    // abriu a pergunta: o foco vai pro "Cancelar", e a lista rola até ele se a
    // pessoa estiver no fim da janela
    effect(() => this.cancelButton()?.nativeElement.focus());
  }

  private dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  private shortDateFormat = new Intl.DateTimeFormat(locale); // celular: 22/12/2026

  removeCollaborator(person: CollabPerson) {
    return this.remove(person, t('{name} não é mais seu colaborador.', { name: person.name }));
  }

  refuse(person: CollabPerson) {
    return this.remove(person, t('Solicitação de {name} recusada.', { name: person.name }));
  }

  cancelRequest(person: CollabPerson) {
    return this.remove(person, t('Solicitação para {name} cancelada.', { name: person.name }));
  }

  private async remove(person: CollabPerson, message: string) {
    if (this.removing() !== null) return;

    this.removing.set(person.requestId);
    await this.collab.remove(person, message);
    this.removing.set(null);
    this.confirming.set(null);
  }

  toggleProjects(person: CollabPerson) {
    this.expanded.update((id) => (id === person.requestId ? null : person.requestId));
  }

  visibleProjects(person: CollabPerson) {
    return person.projects.slice(0, this.visibleLimit());
  }

  // os que ficam atrás do "+N"
  hiddenProjects(person: CollabPerson) {
    return person.projects.slice(this.visibleLimit());
  }

  moreLabel(person: CollabPerson, hidden: number) {
    const text = t(
      hidden === 1 ? '{count} projeto em comum com {name}' : '{count} projetos em comum com {name}',
      { count: hidden, name: person.name },
    );
    return this.small() ? text : '+' + text;
  }

  ownerText(project: SharedProject) {
    return project.mine ? t('Seu projeto') : t('Projeto de {owner}', { owner: project.owner });
  }

  // com o menu "⋯" aberto, o Esc já foi usado pra fechar só ele
  onEscape(event: Event) {
    if (!event.defaultPrevented) this.close();
  }

  // troca esta janela pela do QR code
  showCode() {
    this.close();
    this.collab.openCode();
  }

  formatDate(iso: string) {
    return (this.small() ? this.shortDateFormat : this.dateFormat).format(new Date(iso));
  }

  close() {
    this.collab.closeList();
  }
}
