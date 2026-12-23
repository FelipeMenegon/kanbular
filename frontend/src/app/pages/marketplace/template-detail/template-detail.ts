import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { Dialog } from '../../../shared/components/dialog/dialog';
import {
  Template,
  TemplateCard,
  categoryOf,
  likesLabel,
  usesLabel,
} from '../../../shared/models/template';
import { TemplateService } from '../../../shared/services/template.service';
import { ToastService } from '../../../shared/services/toast.service';
import { OfficialBadge } from '../components/official-badge/official-badge';
import { ReportDialog } from '../components/report-dialog/report-dialog';
import { TemplateBoardSkeleton } from '../components/template-board-skeleton/template-board-skeleton';
import { TemplateBoard } from '../components/template-board/template-board';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

// Um template: o quadro inteiro pra ver antes de usar e curtir
@Component({
  selector: 'app-template-detail',
  imports: [
    Avatar,
    Dialog,
    OfficialBadge,
    ReportDialog,
    RouterLink,
    TemplateBoard,
    TemplateBoardSkeleton,
    TranslatePipe,
  ],
  templateUrl: './template-detail.html',
  styleUrl: './template-detail.scss',
})
export class TemplateDetail {
  private templates = inject(TemplateService);
  private toast = inject(ToastService);
  private router = inject(Router);

  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly id = computed(() => Number(this.params().get('id')));

  protected readonly template = signal<Template | null>(null);
  protected readonly state = signal<'loading' | 'ready' | 'missing' | 'error'>('loading');
  protected readonly usesLabel = usesLabel;
  protected readonly likesLabel = likesLabel;
  protected readonly category = computed(() => categoryOf(this.template()?.card.category ?? 'other'));

  protected readonly using = signal(false);
  protected readonly deleting = signal(false); // janela de exclusão aberta
  protected readonly removing = signal(false);
  protected readonly reporting = signal(false); // janela de denúncia aberta

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.load());
    });
  }

  protected async load() {
    const id = this.id();
    // já vi este template: mostra na hora e confere por trás
    const seen = this.templates.seen(id);
    if (seen) this.template.set(seen);
    this.state.set(seen ? 'ready' : 'loading');
    const version = this.templates.version;
    try {
      const template = await this.templates.get(id);
      if (id !== this.id()) return;
      if (seen && version !== this.templates.version) return; // curti enquanto conferia
      this.template.set(template);
      this.state.set('ready');
    } catch (error) {
      if (id !== this.id()) return;
      const missing = error instanceof HttpErrorResponse && error.status === 404;
      if (seen && !missing) return;
      this.state.set(missing ? 'missing' : 'error');
    }
  }

  protected async use() {
    if (this.using()) return;
    this.using.set(true);
    try {
      const project = await this.templates.use(this.id());
      this.toast.success(t('{project} já está em Meus Projetos', { project: project.name }));
      this.router.navigateByUrl('/');
    } catch (error) {
      this.toast.error(this.templates.errorMessage(error, t('Não foi possível usar o template')));
      this.using.set(false);
    }
  }

  protected toggleLike(card: TemplateCard) {
    this.templates.toggleLike(card, (change) => this.patch(card.id, change));
  }

  private patch(id: number, change: (card: TemplateCard) => TemplateCard) {
    this.template.update((t) => (t?.card.id === id ? { ...t, card: change(t.card) } : t));
  }

  protected async remove() {
    if (this.removing()) return;
    this.removing.set(true);
    try {
      await this.templates.remove(this.id());
      this.toast.success(t('Template excluído'));
      this.router.navigateByUrl('/marketplace');
    } catch (error) {
      this.toast.error(this.templates.errorMessage(error, t('Não foi possível excluir o template')));
      this.deleting.set(false);
    } finally {
      this.removing.set(false);
    }
  }
}
