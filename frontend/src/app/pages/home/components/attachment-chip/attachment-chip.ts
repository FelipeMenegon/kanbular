import { Component, computed, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { fileKind, formatSize } from '../../../../shared/utils/attachments';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';

// um anexo: miniatura (imagem) ou ícone do tipo, nome, tamanho e botão de remover.
// Com href vira link: abre a imagem/pdf no navegador ou baixa o arquivo.
@Component({
  selector: 'app-attachment-chip',
  imports: [NgTemplateOutlet, TranslatePipe],
  templateUrl: './attachment-chip.html',
  styleUrl: './attachment-chip.scss',
})
export class AttachmentChip {
  fileName = input.required<string>();
  size = input.required<number>();
  previewUrl = input<string | null>(null);
  href = input<string | null>(null);
  removable = input(true);

  remove = output<void>();

  kind = computed(() => fileKind(this.fileName()));
  sizeLabel = computed(() => formatSize(this.size()));

  onRemove(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    this.remove.emit();
  }
}
