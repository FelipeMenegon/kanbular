import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { API_URL } from '../config/api.config';
import { TaskComment } from '../models/task-comment';

// Os comentários de uma tarefa. O aviso ao vivo "CommentsChanged" diz quando buscar de novo.
@Service()
export class CommentService {
  private http = inject(HttpClient);

  list(taskId: number) {
    return this.http.get<TaskComment[]>(this.url(taskId));
  }

  // devolve a conversa inteira, já com o novo
  add(taskId: number, text: string) {
    return this.http.post<TaskComment[]>(this.url(taskId), { text });
  }

  remove(taskId: number, id: number) {
    return this.http.delete<void>(`${this.url(taskId)}/${id}`);
  }

  private url(taskId: number) {
    return `${API_URL}/tasks/${taskId}/comments`;
  }
}
