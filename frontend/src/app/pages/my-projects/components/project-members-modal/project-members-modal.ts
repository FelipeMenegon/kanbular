import { A11yModule } from '@angular/cdk/a11y';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { CollabPersonView } from '../../../../shared/models/collaboration';
import { Project } from '../../../../shared/models/project';
import { AccountService } from '../../../../shared/services/account.service';
import { CollaborationService } from '../../../../shared/services/collaboration.service';
import { AdminToggle } from './admin-toggle/admin-toggle';

// o que a janela mostra no lugar das pessoas: as permissões de alguém, ou a
// pergunta antes de remover
interface Panel {
  kind: 'permissions' | 'remove';
  person: CollabPersonView;
}

// menu "⋯" do lado direito do botão, pra não cobrir as outras pessoas; sem
// espaço ali (celular), abre do lado esquerdo. Perto do fim da tela, sobe
const MENU_POSITION: ConnectedPosition[] = [
  { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top', offsetX: 6 },
  { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom', offsetX: 6 },
  { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top', offsetX: -6 },
  { originX: 'start', originY: 'bottom', overlayX: 'end', overlayY: 'bottom', offsetX: -6 },
];

// Janela "Colaboradores do projeto" (clique nos rostinhos do card): quem está
// no projeto. Ela só abre nos meus projetos, então quem
// está vendo é sempre o dono: ele muda permissões, dá admin e remove.
@Component({
  selector: 'app-project-members-modal',
  imports: [A11yModule, AdminToggle, Avatar, CdkMenu, CdkMenuItem, CdkMenuTrigger],
  templateUrl: './project-members-modal.html',
  styleUrl: './project-members-modal.scss',
  host: {
    '(document:keydown.escape)': 'onEscape($event)',
  },
})
export class ProjectMembersModal {
  private collab = inject(CollaborationService);
  private account = inject(AccountService);
  private heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  readonly project = input.required<Project>();
  readonly members = input.required<CollabPersonView[]>();

  readonly closed = output<void>();

  readonly menuPosition = MENU_POSITION;

  readonly panel = signal<Panel | null>(null);
  readonly saving = signal(false);

  // rascunho das permissões abertas: só vale depois do "Salvar"
  readonly admin = signal(false);
  readonly blocked = signal<ReadonlySet<number>>(new Set());

  private dateFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

  readonly title = computed(() => {
    const panel = this.panel();
    if (panel?.kind === 'permissions') return panel.person.name;
    if (panel?.kind === 'remove') return `Remover ${panel.person.name}?`;
    return `Colaboradores de ${this.project().name}`;
  });

  // de quem são as permissões abertas
  readonly editing = computed(() => {
    const panel = this.panel();
    return panel?.kind === 'permissions' ? panel.person : null;
  });

  // embaixo do nome: muda junto com as chaves
  readonly summary = computed(() => {
    if (this.admin()) return 'Admin';
    const { columns } = this.project();
    const free = columns.filter((column) => !this.blocked().has(column.id)).length;
    return this.accessText(free, columns.length) ?? 'Mexe em todas as colunas';
  });

  readonly allBlocked = computed(() => this.project().columns.every(({ id }) => this.blocked().has(id)));

  // o "Salvar" só acende quando o rascunho é diferente do que está valendo
  readonly changed = computed(() => {
    const person = this.editing();
    if (!person) return false;
    const here = this.shared(person);
    if (this.admin() !== (here?.isAdmin ?? false)) return true;
    if (this.admin()) return false;
    const before = here?.blockedColumnIds ?? [];
    const now = this.blocked();
    return before.length !== now.size || before.some((id) => !now.has(id));
  });

  // eu
  readonly me = computed(() => {
    const { name, color, photo } = this.account.account();
    return {
      name: this.account.publicName(),
      avatar: { name, color, photo },
      since: `No projeto desde ${this.formatDate(this.project().createdAt)}`,
    };
  });

  readonly people = computed(() => {
    const total = this.project().columns.length;
    return this.members().map((person) => {
      const here = this.shared(person);
      const free = total - (here?.blockedColumnIds?.length ?? 0);
      return {
        person,
        since: here?.memberSince
          ? `No projeto desde ${this.formatDate(here.memberSince)}`
          : `Colaborador desde ${this.formatDate(person.since)}`,
        admin: here?.isAdmin ?? false,
        // só aparece quando tem alguma coluna bloqueada
        access: this.accessText(free, total),
      };
    });
  });

  // eu + os colaboradores
  readonly count = computed(() => this.members().length + 1);

  openPanel(kind: Panel['kind'], person: CollabPersonView) {
    const here = this.shared(person);
    this.admin.set(here?.isAdmin ?? false);
    this.blocked.set(new Set(here?.blockedColumnIds));
    this.show({ kind, person });
  }

  // com o menu "⋯" aberto, o Esc já foi usado pra fechar só ele
  onEscape(event: Event) {
    if (!event.defaultPrevented) this.back();
  }

  // Esc e "Cancelar": volta pras pessoas; se já está nelas, fecha a janela
  back() {
    if (this.panel()) this.show(null);
    else this.closed.emit();
  }

  setAllowed(columnId: number, allowed: boolean) {
    this.blocked.update((ids) => {
      const next = new Set(ids);
      if (allowed) next.delete(columnId);
      else next.add(columnId);
      return next;
    });
  }

  toggleAll() {
    this.blocked.set(new Set(this.allBlocked() ? [] : this.project().columns.map(({ id }) => id)));
  }

  async savePermissions(person: CollabPersonView) {
    const isAdmin = this.admin();
    const blockedColumnIds = isAdmin ? [] : [...this.blocked()];
    await this.run(this.collab.savePermissions(this.project().id, person, { isAdmin, blockedColumnIds }));
  }

  async remove(person: CollabPersonView) {
    await this.run(this.collab.removeFromProject(this.project().id, person));
  }

  // deu certo: volta pras pessoas. Deu erro: fica onde está (o toast já avisou)
  private async run(change: Promise<boolean>) {
    this.saving.set(true);
    const ok = await change;
    this.saving.set(false);
    if (ok) this.show(null);
  }

  // o botão clicado some da tela: o foco vai pro título, que diz onde a pessoa está
  private show(panel: Panel | null) {
    this.panel.set(panel);
    this.heading().nativeElement.focus();
  }

  // este projeto, na lista de projetos em comum com a pessoa
  private shared(person: CollabPersonView) {
    return person.projects.find((p) => p.id === this.project().id);
  }

  // nada quando a pessoa mexe em todas
  private accessText(free: number, total: number) {
    if (free === total) return null;
    return free === 0 ? 'Só visualiza' : `Mexe em ${free} de ${total} colunas`;
  }

  private formatDate(iso: string) {
    return this.dateFormat.format(new Date(iso));
  }
}
