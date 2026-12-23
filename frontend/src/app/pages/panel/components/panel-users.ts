import { Component, inject, output, signal } from '@angular/core';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { ToastService } from '../../../shared/services/toast.service';
import { PagedList } from '../paged-list';
import { PanelService, PanelUser, formatDate, panelErrorMessage } from '../panel.service';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

type DialogKind = 'edit' | 'password' | 'sessions' | 'photo' | 'block' | 'delete';

@Component({
  selector: 'app-panel-users',
  imports: [Avatar, Dialog, TranslatePipe],
  templateUrl: './panel-users.html',
  styleUrl: './panel-users.scss',
})
export class PanelUsers {
  private panel = inject(PanelService);
  private toast = inject(ToastService);

  // mudou algo que aparece nos números do topo
  readonly changed = output<void>();

  protected readonly date = formatDate;
  protected readonly list = new PagedList(this.panel.users);

  protected readonly dialog = signal<{ kind: DialogKind; user: PanelUser } | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly newPassword = signal('');

  // campos das janelas (no excluir, "email" é a confirmação digitada)
  protected readonly name = signal('');
  protected readonly email = signal('');

  protected ask(kind: DialogKind, user: PanelUser) {
    this.error.set('');
    this.newPassword.set('');
    this.name.set(user.name);
    this.email.set(kind === 'edit' ? user.email : '');
    this.dialog.set({ kind, user });
  }

  protected close() {
    this.dialog.set(null);
    this.newPassword.set('');
  }

  protected save(user: PanelUser) {
    return this.run(t('Conta salva'), () => this.panel.updateUser(user.id, this.name(), this.email()));
  }

  protected endSessions(user: PanelUser) {
    return this.run(t('Pessoa desconectada'), () => this.panel.endSessions(user.id));
  }

  protected removePhoto(user: PanelUser) {
    return this.run(t('Foto removida'), () => this.panel.removePhoto(user.id));
  }

  protected toggleBlock(user: PanelUser) {
    return this.run(user.blocked ? t('Conta desbloqueada') : t('Conta bloqueada'), () =>
      this.panel.setBlocked(user.id, !user.blocked),
    );
  }

  protected remove(user: PanelUser) {
    return this.run(t('Conta excluída'), () => this.panel.deleteUser(user.id));
  }

  // esta não fecha a janela: a senha nova aparece nela
  protected resetPassword(user: PanelUser) {
    return this.run('', async () => {
      this.newPassword.set((await this.panel.resetPassword(user.id)).password);
    });
  }

  protected async copy() {
    try {
      await navigator.clipboard.writeText(this.newPassword());
      this.toast.success(t('Senha copiada'));
    } catch {
      this.toast.error(t('Não deu para copiar. Selecione a senha e copie.'));
    }
  }

  private async run(done: string, action: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
      if (done) {
        this.close();
        this.toast.success(done);
      }
      this.changed.emit();
      await this.list.refresh();
    } catch (error) {
      this.error.set(panelErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
