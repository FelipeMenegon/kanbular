import { Component, ElementRef, effect, inject, input, model, signal, untracked, viewChild } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { TEMPLATE_LIMITS, TemplateComment } from '../../../../shared/models/template';
import { TemplateService } from '../../../../shared/services/template.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { timeAgo } from '../../../../shared/utils/time';
import { ReportDialog } from '../report-dialog/report-dialog';

// Os comentários de um template, do mais novo pro mais antigo
@Component({
  selector: 'app-template-comments',
  imports: [Avatar, ReportDialog],
  templateUrl: './template-comments.html',
  styleUrl: './template-comments.scss',
})
export class TemplateComments {
  private templates = inject(TemplateService);
  private toast = inject(ToastService);

  readonly templateId = input.required<number>();
  readonly count = model.required<number>(); // o total, que a página também mostra

  protected readonly timeAgo = timeAgo;
  protected readonly maxLength = TEMPLATE_LIMITS.comment;

  protected readonly comments = signal<TemplateComment[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly hasMore = signal(false);
  protected readonly text = signal('');
  protected readonly sending = signal(false);
  // comentário esperando a confirmação de exclusão
  protected readonly confirming = signal<number | null>(null);
  protected readonly reporting = signal<TemplateComment | null>(null);

  private field = viewChild<ElementRef<HTMLTextAreaElement>>('field');

  constructor() {
    effect(() => {
      this.templateId();
      untracked(() => {
        this.comments.set([]);
        this.load();
      });
    });
  }

  // sem nada na tela, os mais novos; depois, os seguintes
  protected async load() {
    const id = this.templateId();
    this.state.set('loading');
    try {
      const page = await this.templates.comments(id, this.comments().at(-1)?.id);
      if (id !== this.templateId()) return;
      this.comments.update((list) => [...list, ...page]);
      this.hasMore.set(page.length === TEMPLATE_LIMITS.commentsPage);
      this.state.set('ready');
    } catch {
      if (id === this.templateId()) this.state.set('error');
    }
  }

  protected async send(event: Event) {
    event.preventDefault();
    const text = this.text().trim();
    if (!text || this.sending()) return;

    this.sending.set(true);
    try {
      const comment = await this.templates.addComment(this.templateId(), text);
      this.comments.update((list) => [comment, ...list]);
      this.count.update((n) => n + 1);
      this.text.set('');
      this.field()?.nativeElement.focus();
    } catch (error) {
      this.toast.error(this.templates.errorMessage(error, 'Não foi possível comentar'));
    } finally {
      this.sending.set(false);
    }
  }

  protected async remove(comment: TemplateComment) {
    this.confirming.set(null);
    try {
      await this.templates.removeComment(this.templateId(), comment.id);
      this.comments.update((list) => list.filter((c) => c.id !== comment.id));
      this.count.update((n) => n - 1);
      this.toast.success('Comentário excluído');
    } catch (error) {
      this.toast.error(this.templates.errorMessage(error, 'Não foi possível excluir o comentário'));
    }
  }
}
