import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Service, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PANEL_API } from '../../shared/config/api.config';
import { PersonAvatar } from '../../shared/models/project';
import { ReportReason } from '../../shared/models/template';

// Painel de administração. O endereço dele é secreto e o repositório é público,
// então o nome não aparece em lugar nenhum daqui: quem diz se o endereço digitado
// é o do painel é a API (ver panel.guard.ts). Toda proteção de verdade fica lá:
// sem o endereço certo, a conta do dono e a senha, ela não responde nada.

export interface PanelSummary {
  users: number;
  newUsers: number;
  activeUsers: number;
  blockedUsers: number;
  projects: number;
  tasks: number;
  reports: number; // denúncias esperando
}

export interface PanelUser {
  id: number;
  name: string;
  email: string;
  avatar: PersonAvatar;
  createdAt: string;
  lastSeenAt: string | null;
  blocked: boolean;
  hasPassword: boolean; // false = só entra pelo Google
  projects: number;
  sessions: number;
  isOwner: boolean; // a conta de quem usa o painel: não dá pra mexer por aqui
}

export interface PanelProject {
  id: number;
  name: string;
  isMain: boolean;
  createdAt: string;
  ownerId: number;
  ownerName: string;
  ownerEmail: string;
  tasks: number;
  members: number;
}

export interface PanelTemplate {
  id: number;
  title: string;
  summary: string;
  createdAt: string;
  ownerName: string;
  ownerEmail: string;
  uses: number;
  likes: number;
  comments: number;
}

export interface PanelComment {
  id: number;
  text: string;
  createdAt: string;
  authorName: string;
  authorEmail: string;
  templateId: number;
  templateTitle: string;
}

export interface PanelReport {
  id: number;
  createdAt: string;
  reason: ReportReason | 'automatic'; // automatic = o filtro de conteúdo ficou em dúvida
  details: string;
  reporter: string | null; // null = excluiu a conta
  templateId: number;
  templateTitle: string;
  templateSummary: string;
  commentId: number | null; // null = denunciaram o próprio template
  comment: string | null;
  author: string;
  authorEmail: string;
}

export interface PanelLogEntry {
  id: number;
  at: string;
  action: string;
  ip: string;
}

export interface PanelPage<T> {
  items: T[];
  total: number;
}

@Service()
export class PanelService {
  private http = inject(HttpClient);
  private router = inject(Router);

  // o endereço secreto, só na memória: vai no cabeçalho de cada chamada
  private key = '';

  readonly signedIn = signal(false);

  // este endereço é o do painel?
  async open(key: string): Promise<boolean> {
    try {
      const status = await firstValueFrom(
        this.http.get<{ signedIn: boolean }>(PANEL_API, { headers: { 'X-Panel': key } }),
      );
      this.key = key;
      this.signedIn.set(status.signedIn);
      return true;
    } catch {
      return false;
    }
  }

  async login(password: string) {
    await this.call('POST', '/login', { password });
    this.signedIn.set(true);
  }

  async logout() {
    await this.call('POST', '/logout');
    this.signedIn.set(false);
  }

  summary = () => this.call<PanelSummary>('GET', '/summary');
  log = () => this.call<PanelLogEntry[]>('GET', '/log');

  users = (search: string, page: number) =>
    this.call<PanelPage<PanelUser>>('GET', '/users', undefined, { search, page });
  updateUser = (id: number, name: string, email: string) =>
    this.call('PUT', `/users/${id}`, { name, email });
  resetPassword = (id: number) => this.call<{ password: string }>('POST', `/users/${id}/password`);
  setBlocked = (id: number, blocked: boolean) =>
    this.call('PUT', `/users/${id}/blocked`, { blocked });
  endSessions = (id: number) => this.call('DELETE', `/users/${id}/sessions`);
  removePhoto = (id: number) => this.call('DELETE', `/users/${id}/photo`);
  deleteUser = (id: number) => this.call('DELETE', `/users/${id}`);

  projects = (search: string, page: number) =>
    this.call<PanelPage<PanelProject>>('GET', '/projects', undefined, { search, page });
  deleteProject = (id: number) => this.call('DELETE', `/projects/${id}`);

  templates = (search: string, page: number) =>
    this.call<PanelPage<PanelTemplate>>('GET', '/templates', undefined, { search, page });
  deleteTemplate = (id: number) => this.call('DELETE', `/templates/${id}`);
  comments = (search: string, page: number) =>
    this.call<PanelPage<PanelComment>>('GET', '/comments', undefined, { search, page });
  deleteComment = (id: number) => this.call('DELETE', `/comments/${id}`);

  reports = (search: string, page: number) =>
    this.call<PanelPage<PanelReport>>('GET', '/reports', undefined, { search, page });
  dismissReport = (id: number) => this.call('DELETE', `/reports/${id}`);

  private async call<T = void>(
    method: string,
    path: string,
    body?: unknown,
    params?: Record<string, string | number>,
  ): Promise<T> {
    try {
      return await firstValueFrom(
        this.http.request<T>(method, PANEL_API + path, {
          body,
          params,
          headers: { 'X-Panel': this.key },
        }),
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        // a sessão do painel venceu: volta pra tela da senha
        if (error.status === 401) this.signedIn.set(false);
        // 404 sem explicação = saiu da conta do site: o painel deixa de existir
        if (error.status === 404 && !error.error?.detail) {
          this.signedIn.set(false);
          this.router.navigateByUrl('/');
        }
      }
      throw error;
    }
  }
}

// a API explica o motivo no "detail" (ex.: "Esse email já está cadastrado")
export function panelErrorMessage(error: unknown): string {
  const detail = error instanceof HttpErrorResponse ? error.error?.detail : null;
  return typeof detail === 'string' ? detail : 'Algo deu errado. Tente de novo.';
}

// plural(1, 'conta') = "1 conta"; plural(2, 'conta') = "2 contas"
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
