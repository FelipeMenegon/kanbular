import { Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { PROJECT_COLORS } from '../../../../shared/models/project';
import { Account, publicNameOf } from '../../../../shared/services/account.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { SettingsDraft } from '../../settings-draft';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { t } from '../../../../shared/i18n/translate';

// a foto vai pra API já reduzida (uns 10 KB)
const PHOTO_SIZE = 160;
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-account-settings',
  imports: [Avatar, TranslatePipe],
  templateUrl: './account-settings.html',
  styleUrl: './account-settings.scss',
})
export class AccountSettings {
  readonly draft = inject(SettingsDraft);
  private toast = inject(ToastService);
  private document = inject(DOCUMENT);

  readonly colors = PROJECT_COLORS;

  readonly loadingPhoto = signal(false);
  readonly photoError = signal<string | null>(null);

  // a prévia mostra como os outros te veem: o nome público
  readonly publicName = computed(() => publicNameOf(this.draft.account()));

  set<K extends keyof Account>(key: K, value: Account[K]) {
    this.draft.account.update((account) => ({ ...account, [key]: value }));
  }

  async onPhoto(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ''; // permite escolher o mesmo arquivo de novo
    if (!file) return;

    this.photoError.set(null);

    if (!file.type.startsWith('image/')) {
      this.photoError.set(t('Escolha uma imagem (PNG, JPG ou WebP).'));
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      this.photoError.set(t('A imagem passa de 5 MB. Escolha uma menor.'));
      return;
    }

    this.loadingPhoto.set(true);
    try {
      this.set('photo', await this.resize(file));
    } catch {
      this.photoError.set(t('Não deu pra abrir essa imagem. Tente outra.'));
    } finally {
      this.loadingPhoto.set(false);
    }
  }

  // recorta no centro (quadrado) e reduz pra PHOTO_SIZE
  private async resize(file: File): Promise<string> {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = this.document.createElement('canvas');
    canvas.width = PHOTO_SIZE;
    canvas.height = PHOTO_SIZE;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas indisponível');

    context.imageSmoothingQuality = 'high';
    context.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      PHOTO_SIZE,
      PHOTO_SIZE,
    );
    bitmap.close();

    return canvas.toDataURL('image/webp', 0.85);
  }

  // ---- dados ----

  exportSettings() {
    const blob = new Blob([this.draft.exportFile()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = 'kanbular-configuracoes.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  async importSettings(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (this.draft.importFile(await file.text())) {
      this.toast.success(t('Configurações carregadas. Confira e salve pra aplicar.'));
    } else {
      this.toast.error(t('Esse arquivo não é uma exportação do Kanbular.'));
    }
  }

  restoreDefaults() {
    this.draft.restoreDefaults();
    this.toast.success(t('Padrões carregados. Salve pra aplicar ou descarte pra voltar.'));
  }
}
