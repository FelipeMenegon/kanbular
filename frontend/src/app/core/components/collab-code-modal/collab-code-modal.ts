import { Component, computed, inject, signal } from '@angular/core';
import { formatCode, qrPath } from '../../../shared/models/collaboration';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import { ToastService } from '../../../shared/services/toast.service';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

// Janela do "Gere um código": o meu código, o QR code com o link do convite
// e a opção de trocar por um código novo.
@Component({
  selector: 'app-collab-code-modal',
  imports: [TranslatePipe],
  templateUrl: './collab-code-modal.html',
  styleUrl: './collab-code-modal.scss',
  host: {
    '(document:keydown.escape)': 'close()',
  },
})
export class CollabCodeModal {
  readonly collab = inject(CollaborationService);
  private toast = inject(ToastService);

  readonly code = this.collab.code;
  readonly shownCode = computed(() => formatCode(this.code() ?? ''));
  readonly link = computed(() => {
    const code = this.code();
    return code ? this.collab.inviteUrl(code) : '';
  });

  // o QR é refeito sempre que o código muda (ex.: depois de gerar um novo)
  readonly qr = computed(() => (this.link() ? qrPath(this.link()) : null));

  // trocar o código pede uma confirmação: o código e o QR antigos param de funcionar
  readonly confirming = signal(false);
  readonly regenerating = signal(false);

  copyCode() {
    return this.copy(this.shownCode(), t('Código copiado.'));
  }

  copyLink() {
    return this.copy(this.link(), t('Link do convite copiado.'));
  }

  private async copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.success(done);
    } catch {
      this.toast.error(t('Não foi possível copiar. Selecione e copie manualmente.'));
    }
  }

  async regenerate() {
    this.regenerating.set(true);
    await this.collab.regenerateCode();
    this.regenerating.set(false);
    this.confirming.set(false);
  }

  close() {
    this.collab.closeCode();
  }
}
