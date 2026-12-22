import { DOCUMENT, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { API_URL } from '../config/api.config';
import {
  CollabOverview,
  CollabPerson,
  MemberPermissions,
  EMPTY_OVERVIEW,
  membersByProject,
  normalizeCode,
} from '../models/collaboration';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';

// convite aberto (QR/link) por quem ainda não estava logado: fica guardado
// até o login terminar, aí o authGuard manda a pessoa de volta pro convite
const PENDING_INVITE_KEY = 'kanbular-pending-invite';

// Colaboradores: o meu código (e o QR), os pedidos que chegaram e os que mandei.
@Injectable({
  providedIn: 'root',
})
export class CollaborationService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private document = inject(DOCUMENT);
  private api = `${API_URL}/collaborators`;

  readonly overview = signal<CollabOverview>(EMPTY_OVERVIEW);
  readonly collaborators = computed(() => this.overview().collaborators);
  readonly received = computed(() => this.overview().received);
  readonly sent = computed(() => this.overview().sent);

  // quem está em cada projeto meu (ícones nos cards de Meus Projetos)
  readonly projectMembers = computed(() => membersByProject(this.collaborators()));

  // o meu código; null até abrir a janela "Gere um código" pela primeira vez
  readonly code = signal<string | null>(null);
  readonly codeOpen = signal(false);
  readonly codeError = signal<string | null>(null);

  // janela "Colaboradores" (aberta pelo menu do perfil)
  readonly listOpen = signal(false);

  constructor() {
    // entrou: busca as listas. Saiu: esquece tudo da conta anterior
    effect(() => {
      const user = this.auth.user();
      untracked(() => {
        if (user) this.load();
        else {
          this.overview.set(EMPTY_OVERVIEW);
          this.code.set(null);
          this.codeOpen.set(false);
          this.listOpen.set(false);
        }
      });
    });

    // voltou pra aba do Kanbular: confere se chegou pedido novo
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible' && this.auth.user()) this.load();
    });
  }

  load() {
    this.http.get<CollabOverview>(this.api).subscribe({
      next: (overview) => this.overview.set(overview),
      error: () => {}, // sem a lista, o painel só não mostra os pedidos
    });
  }

  // ---------- janela "Colaboradores" ----------

  // abre já buscando a lista mais nova (alguém pode ter aceitado agora há pouco)
  openList() {
    this.listOpen.set(true);
    this.load();
  }

  closeList() {
    this.listOpen.set(false);
  }

  // ---------- o meu código ----------

  openCode() {
    this.codeOpen.set(true);
    if (!this.code()) this.fetchCode();
  }

  // busca o código; se falhar, a janela mostra o erro e um "Tentar de novo"
  // (em vez de ficar carregando pra sempre)
  fetchCode() {
    this.codeError.set(null);
    this.http.get<{ code: string }>(`${this.api}/code`).subscribe({
      next: ({ code }) => this.code.set(code),
      error: (error) => this.codeError.set(apiMessage(error, 'Não foi possível carregar seu código.')),
    });
  }

  closeCode() {
    this.codeOpen.set(false);
  }

  async regenerateCode() {
    try {
      const { code } = await firstValueFrom(this.http.post<{ code: string }>(`${this.api}/code`, {}));
      this.code.set(code);
      this.toast.success('Novo código gerado. O anterior não funciona mais.');
    } catch (error) {
      this.toast.error(apiMessage(error, 'Não foi possível gerar um novo código.'));
    }
  }

  // o endereço que vai dentro do QR code
  inviteUrl(code: string) {
    return `${this.document.location.origin}/invite/${code}`;
  }

  // ---------- pedidos ----------

  // de quem é o código (tela do convite). Erro vira exceção com a mensagem da API
  async invite(code: string): Promise<{ name: string }> {
    try {
      return await firstValueFrom(this.http.get<{ name: string }>(`${this.api}/invite/${normalizeCode(code)}`));
    } catch (error) {
      throw new Error(apiMessage(error, 'Não foi possível abrir este convite.'));
    }
  }

  // devolve pra quem foi (accepted = já viraram colaboradores), ou null se
  // deu erro (o toast já avisou o motivo)
  async send(code: string): Promise<{ name: string; accepted: boolean } | null> {
    try {
      const result = await firstValueFrom(
        this.http.post<{ name: string; accepted: boolean }>(`${this.api}/requests`, { code }),
      );
      this.toast.success(
        result.accepted
          ? `${result.name} já tinha te convidado: agora vocês são colaboradores!`
          : `Solicitação enviada para ${result.name}.`,
      );
      this.load();
      return result;
    } catch (error) {
      this.toast.error(apiMessage(error, 'Não foi possível enviar a solicitação.'));
      return null;
    }
  }

  accept(person: CollabPerson) {
    this.http.post(`${this.api}/requests/${person.requestId}/accept`, {}).subscribe({
      next: () => {
        this.toast.success(`Agora você e ${person.name} são colaboradores.`);
        this.load();
      },
      error: (error) => this.toast.error(apiMessage(error, 'Não foi possível aceitar.')),
    });
  }

  // recusar um pedido recebido, cancelar um enviado ou desfazer a colaboração.
  // Devolve se deu certo (o toast já avisou o resultado)
  async remove(person: CollabPerson, message: string): Promise<boolean> {
    try {
      await firstValueFrom(this.http.delete(`${this.api}/requests/${person.requestId}`));
      this.toast.success(message);
      this.load();
      return true;
    } catch (error) {
      this.toast.error(apiMessage(error, 'Não foi possível concluir.'));
      return false;
    }
  }

  // ---------- pessoas de um projeto meu (eu sou o dono) ----------

  // PUT /api/projects/{id}/members/{userId}/permissions. Devolve se deu certo
  async savePermissions(projectId: number, person: CollabPerson, permissions: MemberPermissions) {
    return this.changeMember(
      this.http.put(`${this.memberUrl(projectId, person)}/permissions`, permissions),
      `Permissões de ${person.name} atualizadas.`,
      'Não foi possível salvar as permissões.',
    );
  }

  // DELETE /api/projects/{id}/members/{userId}: sai do projeto, mas continua colaborador
  async removeFromProject(projectId: number, person: CollabPerson) {
    return this.changeMember(
      this.http.delete(this.memberUrl(projectId, person)),
      `${person.name} saiu do projeto.`,
      'Não foi possível remover do projeto.',
    );
  }

  private memberUrl(projectId: number, person: CollabPerson) {
    return `${API_URL}/projects/${projectId}/members/${person.userId}`;
  }

  // espera a lista nova antes de responder: a janela já volta com tudo certo
  private async changeMember(request: Observable<unknown>, done: string, failed: string): Promise<boolean> {
    try {
      await firstValueFrom(request);
    } catch (error) {
      this.toast.error(apiMessage(error, failed));
      return false;
    }
    try {
      this.overview.set(await firstValueFrom(this.http.get<CollabOverview>(this.api)));
    } catch {
      // mudou, só não deu pra atualizar a tela agora
    }
    this.toast.success(done);
    return true;
  }

  // ---------- convite aberto antes do login ----------

  savePendingInvite(code: string) {
    try {
      sessionStorage.setItem(PENDING_INVITE_KEY, normalizeCode(code));
    } catch {
      // storage bloqueado: depois do login a pessoa só precisa abrir o link de novo
    }
  }

  // devolve e apaga: o convite é retomado uma vez só
  takePendingInvite(): string | null {
    try {
      const code = sessionStorage.getItem(PENDING_INVITE_KEY);
      sessionStorage.removeItem(PENDING_INVITE_KEY);
      return code || null;
    } catch {
      return null;
    }
  }
}

// a API manda o motivo no campo "detail" do erro; 429 = passou do limite de tentativas
function apiMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse && error.status === 429) {
    return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
  }
  const detail = (error as { error?: { detail?: unknown } })?.error?.detail;
  return typeof detail === 'string' && detail.length < 120 ? detail : fallback;
}
