import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom } from 'rxjs';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { MAX_COMMENT_LENGTH } from '../../../../shared/models/task';
import { TaskComment } from '../../../../shared/models/task-comment';
import { AuthService } from '../../../../shared/services/auth.service';
import { CommentService } from '../../../../shared/services/comment.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { RealtimeService } from '../../../../shared/services/realtime.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { timeAgo } from '../../../../shared/utils/time';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { t } from '../../../../shared/i18n/translate';

// A conversa de uma tarefa. Vai na hora (não espera o "Salvar" da janela) e
// aparece ao vivo pra quem está com a mesma tarefa aberta.
@Component({
  selector: 'app-task-comments',
  imports: [Avatar, TranslatePipe],
  templateUrl: './task-comments.html',
  styleUrl: './task-comments.scss',
})
export class TaskComments {
  private api = inject(CommentService);
  private auth = inject(AuthService);
  private projects = inject(ProjectService);
  private toast = inject(ToastService);

  readonly taskId = input.required<number>();
  readonly canWrite = input(true);
  // dono e admins apagam qualquer comentário; os outros, só os seus
  readonly canModerate = input(false);

  protected readonly maxLength = MAX_COMMENT_LENGTH;
  protected readonly timeAgo = timeAgo;

  protected readonly comments = signal<TaskComment[]>([]);
  protected readonly loaded = signal(false);
  protected readonly draft = signal('');
  protected readonly sending = signal(false);

  // tem um comentário escrito e não enviado (a janela pergunta antes de fechar)
  readonly hasDraft = computed(() => this.draft().trim().length > 0);

  constructor() {
    effect(() => {
      this.taskId();
      untracked(() => {
        this.comments.set([]);
        this.loaded.set(false);
        this.load();
      });
    });

    inject(RealtimeService)
      .on('CommentsChanged')
      .pipe(
        filter((taskId) => taskId === this.taskId()),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.load());
  }

  private load() {
    const taskId = this.taskId();
    this.api.list(taskId).subscribe({
      next: (comments) => {
        if (taskId !== this.taskId()) return;
        this.comments.set(comments);
        this.loaded.set(true);
      },
      error: () => {
        if (!this.loaded()) this.toast.error(t('Não foi possível carregar os comentários'));
      },
    });
  }

  protected canDelete(comment: TaskComment) {
    return this.canModerate() || (this.canWrite() && comment.author.userId === this.auth.user()?.id);
  }

  // Ctrl+Enter envia o comentário; sem o stopPropagation, salvaria a tarefa também
  protected sendWithShortcut(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    this.send();
  }

  protected async send() {
    const text = this.draft().trim();
    if (!text || this.sending()) return;

    this.sending.set(true);
    try {
      this.comments.set(await firstValueFrom(this.api.add(this.taskId(), text)));
      this.draft.set('');
    } catch (error) {
      this.toast.error(this.projects.apiMessage(error, t('Não foi possível enviar o comentário')));
    }
    this.sending.set(false);
  }

  protected remove(comment: TaskComment) {
    if (!confirm(t('Excluir este comentário?'))) return;

    this.comments.update((list) => list.filter((c) => c.id !== comment.id));
    this.api.remove(this.taskId(), comment.id).subscribe({
      error: (error) => {
        this.toast.error(this.projects.apiMessage(error, t('Não foi possível excluir o comentário')));
        this.load();
      },
    });
  }
}
