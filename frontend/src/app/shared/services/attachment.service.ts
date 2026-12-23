import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../config/api.config';
import { Attachment } from '../models/attachment';
import { apiMessage } from './collaboration.service';
import { t } from '../i18n/translate';

// a API recusou o arquivo: o nome dele e o motivo
export function uploadErrorMessage(file: File, error: unknown) {
  return t('"{name}" não foi anexado. {reason}', {
    name: file.name,
    reason: apiMessage(error, t('Confira sua internet e tente de novo.')),
  });
}

@Injectable({
  providedIn: 'root',
})
export class AttachmentService {
  private http = inject(HttpClient);
  private apiUrl = API_URL;

  // GET /api/tasks/{taskId}/attachments
  list(taskId: number) {
    return this.http.get<Attachment[]>(`${this.apiUrl}/tasks/${taskId}/attachments`);
  }

  // POST /api/tasks/{taskId}/attachments (um arquivo por requisição)
  upload(taskId: number, file: File) {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<Attachment>(`${this.apiUrl}/tasks/${taskId}/attachments`, form);
  }

  // POST /api/attachments/inline: imagem colada na descrição. Sobe sem task;
  // a API liga ela à task quando a descrição com o [[img:ID]] é salva.
  uploadInline(file: File) {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<Attachment>(`${this.apiUrl}/attachments/inline`, form);
  }

  // DELETE /api/attachments/{id}
  delete(id: number) {
    return this.http.delete(`${this.apiUrl}/attachments/${id}`);
  }

  // imagem e pdf abrem no navegador; download=true sempre baixa
  url(id: number, download = false) {
    return `${this.apiUrl}/attachments/${id}${download ? '?download=true' : ''}`;
  }
}
