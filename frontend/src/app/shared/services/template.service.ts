import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../config/api.config';
import { Project } from '../models/project';
import {
  ReportReason,
  SaveTemplate,
  Template,
  TemplateCard,
  TemplateComment,
  TemplateFilters,
} from '../models/template';
import { ProjectService } from './project.service';
import { ToastService } from './toast.service';

// As chamadas do Marketplace. O estado fica em cada página: nada daqui precisa
// sobreviver a sair dela.
@Service()
export class TemplateService {
  private http = inject(HttpClient);
  private projects = inject(ProjectService);
  private toast = inject(ToastService);
  private apiUrl = `${API_URL}/templates`;

  list(filters: TemplateFilters, page: number) {
    return firstValueFrom(
      this.http.get<{ items: TemplateCard[]; total: number }>(this.apiUrl, {
        params: { ...filters, page },
      }),
    );
  }

  get(id: number) {
    return firstValueFrom(this.http.get<Template>(`${this.apiUrl}/${id}`));
  }

  // id null = publica um novo
  save(id: number | null, template: SaveTemplate) {
    return firstValueFrom(
      id === null
        ? this.http.post<Template>(this.apiUrl, template)
        : this.http.put<Template>(`${this.apiUrl}/${id}`, template),
    );
  }

  remove(id: number) {
    return firstValueFrom(this.http.delete<void>(`${this.apiUrl}/${id}`));
  }

  // cria a cópia em "Meus Projetos" e já deixa ela como o projeto aberto
  async use(id: number) {
    const project = await firstValueFrom(this.http.post<Project>(`${this.apiUrl}/${id}/use`, null));
    this.projects.open(project);
    return project;
  }

  // Muda na tela na hora e desfaz se a API recusar. "patch" aplica a mudança no
  // card que a página guarda.
  async toggleLike(
    { id, liked }: TemplateCard,
    patch: (change: (card: TemplateCard) => TemplateCard) => void,
  ) {
    const url = `${this.apiUrl}/${id}/like`;
    const show = (on: boolean) =>
      patch((card) =>
        card.liked === on ? card : { ...card, liked: on, likes: card.likes + (on ? 1 : -1) },
      );

    show(!liked);
    try {
      await firstValueFrom(liked ? this.http.delete<void>(url) : this.http.put<void>(url, null));
    } catch (error) {
      show(liked);
      this.toast.error(this.errorMessage(error, 'Não foi possível curtir'));
    }
  }

  // before: os mais antigos que este comentário
  comments(id: number, before?: number) {
    return firstValueFrom(
      this.http.get<TemplateComment[]>(`${this.apiUrl}/${id}/comments`, {
        params: before === undefined ? {} : { before },
      }),
    );
  }

  addComment(id: number, text: string) {
    return firstValueFrom(
      this.http.post<TemplateComment>(`${this.apiUrl}/${id}/comments`, { text }),
    );
  }

  removeComment(id: number, commentId: number) {
    return firstValueFrom(this.http.delete<void>(`${this.apiUrl}/${id}/comments/${commentId}`));
  }

  // commentId null = denuncia o próprio template
  report(id: number, commentId: number | null, reason: ReportReason, details: string) {
    const target = commentId === null ? `${id}` : `${id}/comments/${commentId}`;
    return firstValueFrom(
      this.http.post<void>(`${this.apiUrl}/${target}/report`, { reason, details }),
    );
  }

  errorMessage(error: unknown, fallback: string) {
    if (error instanceof HttpErrorResponse && error.status === 429) {
      return 'Muitos pedidos seguidos. Espere um minuto e tente de novo';
    }
    return this.projects.apiMessage(error, fallback);
  }
}
