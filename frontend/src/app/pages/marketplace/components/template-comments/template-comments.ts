import { Component, ElementRef, computed, effect, inject, input, model, signal, untracked, viewChild } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { TEMPLATE_LIMITS, TemplateComment } from '../../../../shared/models/template';
import { AccountService } from '../../../../shared/services/account.service';
import { TemplateService } from '../../../../shared/services/template.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { timeAgo } from '../../../../shared/utils/time';
import { ReportDialog } from '../report-dialog/report-dialog';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { t } from '../../../../shared/i18n/translate';

// Os comentários de um template, do mais novo pro mais antigo
@Component({
  selector: 'app-template-comments',
  imports: [Avatar, ReportDialog, TranslatePipe],
  templateUrl: './template-comments.html',
  styleUrl: './template-comments.scss',
})
export class TemplateComments {
  private templates = inject(TemplateService);
  private toast = inject(ToastService);
  protected readonly account = inject(AccountService);

  readonly templateId = input.required<number>();
  readonly count = model.required<number>(); // o total, que a página também mostra

  protected readonly timeAgo = timeAgo;
  protected readonly maxLength = TEMPLATE_LIMITS.comment;

  protected readonly comments = signal<TemplateComment[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly hasMore = signal(false);
  // carregando: uma linha cinza por comentário que falta, no máximo 3
  protected readonly skeletons = computed(() =>
    Array.from({ length: Math.min(3, Math.max(0, this.count() - this.comments().length)) }),
  );
  protected readonly text = signal('');
  // o contador só aparece quando falta pouco pro limite
  protected readonly nearLimit = computed(() => this.text().length >= this.maxLength * 0.8);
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
      this.toast.error(this.templates.errorMessage(error, t('Não foi possível comentar')));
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
      this.toast.success(t('Comentário excluído'));
    } catch (error) {
      this.toast.error(this.templates.errorMessage(error, t('Não foi possível excluir o comentário')));
    }
  }
}
