import { A11yModule } from '@angular/cdk/a11y';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { PendingInvite, Project, ProjectPerson, ProjectRole } from '../../../../shared/models/project';
import { AccountService } from '../../../../shared/services/account.service';
import { AuthService } from '../../../../shared/services/auth.service';
import { CollaborationService } from '../../../../shared/services/collaboration.service';
import { ProjectPeopleService } from '../../../../shared/services/project-people.service';
import { PermissionToggle } from '../../../../shared/components/permission-toggle/permission-toggle';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { locale, t } from '../../../../shared/i18n/translate';

// o que a janela mostra no lugar das pessoas: as permissões de alguém, quem dá
// pra convidar, ou a pergunta antes de remover alguém, passar o projeto ou sair
type Panel =
  | { kind: 'permissions'; person: ProjectPerson }
  | { kind: 'remove'; person: ProjectPerson }
  | { kind: 'owner'; person: ProjectPerson }
  | { kind: 'invite' }
  | { kind: 'leave' };

const ROLE_NAMES: Record<ProjectRole, string | null> = {
  owner: t('Dono'),
  admin: t('Admin'),
  member: null, // sem etiqueta: é o comum
};

// menu "⋯" do lado direito do botão, pra não cobrir as outras pessoas; sem
// espaço ali (celular), abre do lado esquerdo. Perto do fim da tela, sobe
const MENU_POSITION: ConnectedPosition[] = [
  { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top', offsetX: 6 },
  { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom', offsetX: 6 },
  { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top', offsetX: -6 },
  { originX: 'start', originY: 'bottom', overlayX: 'end', overlayY: 'bottom', offsetX: -6 },
];

// Janela "Colaboradores do projeto" (clique nos rostinhos do card): quem está
// no projeto e os convites sem resposta. O que cada um vê aqui depende do papel:
// - dono: convida, muda permissões, dá admin, remove e pode passar o projeto;
// - admin: cuida dos membros comuns, e convida se o dono deixar;
// - membro: só vê as pessoas.
// Quem está sozinho no projeto cai direto em "Convidar pessoas".
// A API confere tudo de novo; aqui é só pra não mostrar botão que não funciona.
@Component({
  selector: 'app-project-members-modal',
  imports: [A11yModule, Avatar, CdkMenu, CdkMenuItem, CdkMenuTrigger, PermissionToggle, TranslatePipe],
  templateUrl: './project-members-modal.html',
  styleUrl: './project-members-modal.scss',
  host: {
    '(document:keydown.escape)': 'onEscape($event)',
  },
})
export class ProjectMembersModal {
  private projectPeople = inject(ProjectPeopleService);
  private collab = inject(CollaborationService);
  private account = inject(AccountService);
  private auth = inject(AuthService);
  private heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  readonly project = input.required<Project>();

  readonly closed = output<void>();

  readonly menuPosition = MENU_POSITION;

  // só eu, e ninguém convidado: uma lista só comigo não serve pra nada
  readonly alone = computed(() => {
    const { people, invites } = this.project();
    return people.length === 1 && !invites.length;
  });

  // o que a pessoa abriu; sem nada aberto, a lista (ou o convite, pra quem está sozinho)
  private readonly chosen = signal<Panel | null>(null);
  readonly panel = computed<Panel | null>(
    () => this.chosen() ?? (this.alone() && this.project().canInvite ? { kind: 'invite' } : null),
  );
  readonly saving = signal(false);

  // rascunho das permissões abertas: só vale depois do "Salvar"
  readonly admin = signal(false);
  readonly mayInvite = signal(false);
  readonly blocked = signal<ReadonlySet<number>>(new Set());

  private dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });

  readonly isOwner = computed(() => this.project().role === 'owner');

  readonly title = computed(() => {
    const panel = this.panel();
    switch (panel?.kind) {
      case 'permissions':
        return panel.person.name;
      case 'remove':
        return t('Remover {name}?', { name: panel.person.name });
      case 'owner':
        return t('Passar o projeto para {name}?', { name: panel.person.name });
      case 'invite':
        return t('Convidar pessoas');
      case 'leave':
        return t('Sair de {project}?', { project: this.project().name });
      default:
        return t('Colaboradores de {project}', { project: this.project().name });
    }
  });

  // de quem são as permissões abertas
  readonly editing = computed(() => {
    const panel = this.panel();
    return panel?.kind === 'permissions' ? panel.person : null;
  });

  // embaixo do nome: muda junto com as chaves
  readonly summary = computed(() => {
    if (this.admin()) return this.mayInvite() ? t('Admin, pode convidar pessoas') : t('Admin');
    const { columns } = this.project();
    const free = columns.filter((column) => !this.blocked().has(column.id)).length;
    return this.accessText(free, columns.length) ?? t('Mexe em todas as colunas');
  });

  readonly allBlocked = computed(() => this.project().columns.every(({ id }) => this.blocked().has(id)));

  // o "Salvar" só acende quando o rascunho é diferente do que está valendo
  readonly changed = computed(() => {
    const person = this.editing();
    if (!person) return false;
    if (this.admin() !== (person.role === 'admin')) return true;
    if (this.admin()) return this.mayInvite() !== person.canInvite;
    const now = this.blocked();
    return person.blockedColumnIds.length !== now.size || person.blockedColumnIds.some((id) => !now.has(id));
  });

  readonly people = computed(() => {
    const project = this.project();
    const myId = this.auth.user()?.id;
    const { name, color, photo } = this.account.account();

    return project.people.map((person) => {
      const me = person.userId === myId;
      // as permissões dos outros só vêm pra quem cuida das pessoas; as minhas, sempre
      const blocked = me ? project.blockedColumnIds : person.blockedColumnIds;
      return {
        person,
        me,
        name: me ? this.account.publicName() : person.name,
        avatar: me ? { name, color, photo } : person.avatar,
        role: ROLE_NAMES[person.role],
        since: t('No projeto desde {date}', { date: this.formatDate(person.since) }),
        // só aparece quando tem alguma coluna bloqueada
        access: this.accessText(project.columns.length - blocked.length, project.columns.length),
        manageable: !me && (this.isOwner() || (project.role === 'admin' && person.role === 'member')),
      };
    });
  });

  readonly invites = computed(() =>
    this.project().invites.map((invite) => ({
      invite,
      since: t('Convite enviado em {date}', { date: this.formatDate(invite.createdAt) }),
    })),
  );

  // meus colaboradores que ainda não estão aqui nem foram convidados
  readonly candidates = computed(() => {
    const { people, invites } = this.project();
    const here = new Set([...people, ...invites].map((person) => person.userId));
    return this.collab
      .collaborators()
      .filter((person) => !here.has(person.userId));
  });
  readonly hasCollaborators = computed(() => this.collab.collaborators().length > 0);

  // a pessoa com um convite indo ou sendo cancelado agora (Users.id)
  readonly busyId = signal<number | null>(null);

  openPermissions(person: ProjectPerson) {
    this.admin.set(person.role === 'admin');
    this.mayInvite.set(person.canInvite);
    this.blocked.set(new Set(person.blockedColumnIds));
    this.show({ kind: 'permissions', person });
  }

  // quem vira admin já pode convidar; o dono desliga se não quiser
  setAdmin(on: boolean) {
    this.admin.set(on);
    this.mayInvite.set(on);
  }

  // com o menu "⋯" aberto, o Esc já foi usado pra fechar só ele
  onEscape(event: Event) {
    if (!event.defaultPrevented) this.back();
  }

  // Esc e "Cancelar": volta pras pessoas; se já está nelas (ou sozinho), fecha a janela
  back() {
    if (this.panel() && !this.alone()) this.show(null);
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

  async savePermissions(person: ProjectPerson) {
    const isAdmin = this.admin();
    await this.run(
      this.projectPeople.savePermissions(this.project(), person, {
        isAdmin,
        canInvite: isAdmin && this.mayInvite(),
        blockedColumnIds: isAdmin ? [] : [...this.blocked()],
      }),
    );
  }

  async remove(person: ProjectPerson) {
    await this.run(this.projectPeople.remove(this.project(), person));
  }

  async makeOwner(person: ProjectPerson) {
    await this.run(this.projectPeople.makeOwner(this.project(), person));
  }

  // o projeto some da lista na hora, e esta janela fecha junto com ele
  leave() {
    this.projectPeople.leave(this.project());
  }

  async invite(person: { userId: number; name: string }) {
    // conta antes: a lista só muda quando o projeto atualizado chega
    const last = this.candidates().length === 1;
    this.chosen.set({ kind: 'invite' }); // continua aqui depois do primeiro convite
    this.busyId.set(person.userId);
    const ok = await this.projectPeople.invite(this.project(), person);
    this.busyId.set(null);
    // não sobrou ninguém pra convidar: volta pra lista, com o convite pendente
    if (ok && last && this.panel()?.kind === 'invite') this.show(null);
  }

  async cancelInvite(invite: PendingInvite) {
    this.busyId.set(invite.userId);
    await this.projectPeople.cancelInvite(invite);
    this.busyId.set(null);
  }

  // sem colaboradores ainda: troca esta janela pela do código de convite
  showCode() {
    this.closed.emit();
    this.collab.openCode();
  }

  // deu certo: volta pras pessoas. Deu erro: fica onde está (o toast já avisou)
  private async run(change: Promise<boolean>) {
    this.saving.set(true);
    const ok = await change;
    this.saving.set(false);
    if (ok) this.show(null);
  }

  // o botão clicado some da tela: o foco vai pro título, que diz onde a pessoa está
  show(panel: Panel | null) {
    this.chosen.set(panel);
    this.heading().nativeElement.focus();
  }

  // nada quando a pessoa mexe em todas
  private accessText(free: number, total: number) {
    if (free === total) return null;
    return free === 0 ? t('Só visualiza') : t('Mexe em {free} de {total} colunas', { free, total });
  }

  private formatDate(iso: string) {
    return this.dateFormat.format(new Date(iso));
  }
}
