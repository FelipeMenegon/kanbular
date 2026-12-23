import { HttpClient } from '@angular/common/http';
import { Service, effect, inject, signal, untracked } from '@angular/core';
import { Observable, firstValueFrom, merge } from 'rxjs';
import { API_URL } from '../config/api.config';
import { ProjectInvite } from '../models/collaboration';
import { MemberPermissions, PendingInvite, Project } from '../models/project';
import { AuthService } from './auth.service';
import { apiMessage } from './collaboration.service';
import { ProjectService } from './project.service';
import { RealtimeService } from './realtime.service';
import { ToastService } from './toast.service';
import { t } from '../i18n/translate';

type Person = { userId: number; name: string };

// As pessoas dos projetos: convidar, aceitar convite, permissões, remover e sair.
// Quem está em cada projeto vem junto com ele (Project.people).
@Service()
export class ProjectPeopleService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private projects = inject(ProjectService);
  private realtime = inject(RealtimeService);
  private toast = inject(ToastService);

  // convites que eu recebi e ainda não respondi (aparecem no sino)
  readonly invites = signal<ProjectInvite[]>([]);

  constructor() {
    effect(() => {
      const loggedIn = this.auth.loggedIn();
      untracked(() => (loggedIn ? this.loadInvites() : this.invites.set([])));
    });

    merge(this.realtime.on('InvitesChanged'), this.realtime.reconnected).subscribe(() => this.loadInvites());
  }

  // GET /api/invites
  loadInvites() {
    this.http.get<ProjectInvite[]>(`${API_URL}/invites`).subscribe({
      next: (invites) => this.invites.set(invites),
      error: () => {}, // sem a lista, o sino só não mostra os convites
    });
  }

  // ---------- convites que eu recebi ----------

  accept(invite: ProjectInvite) {
    return this.answer(
      invite,
      this.http.post(`${API_URL}/invites/${invite.id}/accept`, {}),
      t('Você entrou em {project}.', { project: invite.projectName }),
      t('Não foi possível aceitar o convite.'),
    );
  }

  refuse(invite: ProjectInvite) {
    return this.answer(
      invite,
      this.http.delete(`${API_URL}/invites/${invite.id}`),
      t('Convite para {project} recusado.', { project: invite.projectName }),
      t('Não foi possível recusar o convite.'),
    );
  }

  // some da lista na hora; se deu errado, busca de novo o que sobrou
  private async answer(invite: ProjectInvite, request: Observable<unknown>, done: string, failed: string) {
    this.invites.update((invites) => invites.filter((i) => i.id !== invite.id));
    const ok = await this.change(request, done, failed);
    if (!ok) this.loadInvites();
  }

  // ---------- pessoas de um projeto ----------
  // Todos devolvem se deu certo (o toast já avisou o resultado).

  // POST /api/projects/{id}/invites
  invite(project: Project, person: Person) {
    return this.change(
      this.http.post(`${API_URL}/projects/${project.id}/invites`, { userId: person.userId }),
      t('Convite enviado para {name}.', { name: person.name }),
      t('Não foi possível enviar o convite.'),
    );
  }

  cancelInvite(invite: PendingInvite) {
    return this.change(
      this.http.delete(`${API_URL}/invites/${invite.id}`),
      t('Convite para {name} cancelado.', { name: invite.name }),
      t('Não foi possível cancelar o convite.'),
    );
  }

  // PUT /api/projects/{id}/members/{userId}/permissions
  savePermissions(project: Project, person: Person, permissions: MemberPermissions) {
    return this.change(
      this.http.put(`${this.memberUrl(project, person.userId)}/permissions`, permissions),
      t('Permissões de {name} atualizadas.', { name: person.name }),
      t('Não foi possível salvar as permissões.'),
    );
  }

  // DELETE /api/projects/{id}/members/{userId}: sai do projeto, mas continua colaborador
  remove(project: Project, person: Person) {
    return this.change(
      this.http.delete(this.memberUrl(project, person.userId)),
      t('{name} saiu do projeto.', { name: person.name }),
      t('Não foi possível remover do projeto.'),
    );
  }

  // PUT /api/projects/{id}/owner: a pessoa vira a dona, e eu fico como admin
  makeOwner(project: Project, person: Person) {
    return this.change(
      this.http.put(`${API_URL}/projects/${project.id}/owner`, { userId: person.userId }),
      t('{name} agora é quem cuida de {project}.', { name: person.name, project: project.name }),
      t('Não foi possível passar o projeto.'),
    );
  }

  // DELETE /api/projects/{id}/members/me. Tira da tela antes de pedir: assim o
  // aviso "perdeu o acesso", que chega ao vivo, já encontra o projeto fora.
  leave(project: Project) {
    this.projects.forget(project.id);
    return this.change(
      this.http.delete(this.memberUrl(project, 'me')),
      t('Você saiu de {project}.', { project: project.name }),
      t('Não foi possível sair do projeto.'),
    );
  }

  private memberUrl(project: Project, member: number | 'me') {
    return `${API_URL}/projects/${project.id}/members/${member}`;
  }

  // espera a lista nova antes de responder: a janela já volta com tudo certo
  private async change(request: Observable<unknown>, done: string, failed: string): Promise<boolean> {
    let error: unknown = null;
    try {
      await firstValueFrom(request);
    } catch (reason) {
      error = reason;
    }

    await this.projects.load();
    if (error) this.toast.error(apiMessage(error, failed));
    else this.toast.success(done);
    return !error;
  }
}
