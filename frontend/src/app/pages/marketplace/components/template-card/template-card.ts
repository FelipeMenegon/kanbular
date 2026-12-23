import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { CoverPreview } from '../../../../shared/components/cover-preview/cover-preview';
import { TemplateCard, categoryOf, likesLabel, usesLabel } from '../../../../shared/models/template';
import { OfficialBadge } from '../official-badge/official-badge';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';

// Um template na grade: a capa mostra o formato real do quadro (uma barra por
// coluna, na altura de quantas tarefas ela tem). O link é tudo menos o
// rodapé: um botão (o de curtir) não pode ficar dentro de um link.
@Component({
  selector: 'app-template-card',
  imports: [Avatar, CoverPreview, OfficialBadge, RouterLink, TranslatePipe],
  templateUrl: './template-card.html',
  styleUrl: './template-card.scss',
})
export class TemplateCardComponent {
  readonly template = input.required<TemplateCard>();
  readonly likeToggled = output();

  protected readonly usesLabel = usesLabel;
  protected readonly likesLabel = likesLabel;
  protected readonly category = computed(() => categoryOf(this.template().category));
  protected readonly tasks = computed(() => this.template().columns.map((c) => c.tasks));
}
