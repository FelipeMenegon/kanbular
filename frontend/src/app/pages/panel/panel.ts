import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, afterRenderEffect, inject, signal, viewChild } from '@angular/core';
import { PanelComments } from './components/panel-comments';
import { PanelLog } from './components/panel-log';
import { PanelProjects } from './components/panel-projects';
import { PanelReports } from './components/panel-reports';
import { PanelTemplates } from './components/panel-templates';
import { PanelUsers } from './components/panel-users';
import { PanelService, PanelSummary, panelErrorMessage } from './panel.service';

type Tab = 'users' | 'projects' | 'templates' | 'comments' | 'reports' | 'log';

@Component({
  selector: 'app-panel',
  imports: [PanelUsers, PanelProjects, PanelTemplates, PanelComments, PanelReports, PanelLog],
  templateUrl: './panel.html',
  styleUrl: './panel.scss',
})
export class Panel {
  protected readonly panel = inject(PanelService);

  protected readonly tabs: { value: Tab; label: string }[] = [
    { value: 'users', label: 'Contas' },
    { value: 'projects', label: 'Projetos' },
    { value: 'templates', label: 'Templates' },
    { value: 'comments', label: 'Comentários' },
    { value: 'reports', label: 'Denúncias' },
    { value: 'log', label: 'Registro' },
  ];
  protected readonly tab = signal<Tab>('users');
  protected readonly summary = signal<PanelSummary | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  private password = viewChild<ElementRef<HTMLInputElement>>('password');

  constructor() {
    if (this.panel.signedIn()) this.loadSummary();
    afterRenderEffect(() => this.password()?.nativeElement.focus());
  }

  protected async login(event: Event) {
    event.preventDefault();
    const input = this.password()!.nativeElement;
    if (!input.value || this.busy()) return;

    this.busy.set(true);
    this.error.set('');
    try {
      await this.panel.login(input.value);
      this.loadSummary();
    } catch (error) {
      const wrong = error instanceof HttpErrorResponse && error.status === 401;
      this.error.set(wrong ? 'Senha incorreta.' : panelErrorMessage(error));
      input.select();
    } finally {
      this.busy.set(false);
    }
  }

  protected async logout() {
    // já tinha vencido? O service volta pra tela da senha do mesmo jeito
    await this.panel.logout().catch(() => {});
    this.summary.set(null);
  }

  // excluir um template ou uma conta leva junto as denúncias: confere a cada aba
  protected show(tab: Tab) {
    this.tab.set(tab);
    this.loadSummary();
  }

  // os números são um extra: se falharem, o resto continua funcionando
  protected async loadSummary() {
    this.summary.set(await this.panel.summary().catch(() => null));
  }
}
