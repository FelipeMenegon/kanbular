import { Component, inject, signal } from '@angular/core';
import { PanelLogEntry, PanelService, formatDate, panelErrorMessage } from '../panel.service';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

// as últimas 200 coisas que aconteceram no painel, inclusive senhas erradas
@Component({
  selector: 'app-panel-log',
  imports: [TranslatePipe],
  styleUrl: './_panel-list.scss',
  template: `
    <ul class="list">
      @for (entry of entries(); track entry.id) {
        <li class="row">
          <div class="who">
            <strong>{{ entry.action }}</strong>
          </div>
          <div class="meta">
            <div>{{ date(entry.at) }}</div>
            <div i18n>IP {{ entry.ip || ('desconhecido' | t) }}</div>
          </div>
        </li>
      } @empty {
        <li class="empty" [class.error-text]="failed()">{{ status() }}</li>
      }
    </ul>
  `,
})
export class PanelLog {
  private panel = inject(PanelService);

  protected readonly date = formatDate;
  protected readonly entries = signal<PanelLogEntry[]>([]);
  protected readonly status = signal(t('Carregando…'));
  protected readonly failed = signal(false);

  constructor() {
    this.panel
      .log()
      .then((entries) => {
        this.entries.set(entries);
        this.status.set(t('Nada por aqui ainda.'));
      })
      .catch((error) => {
        this.failed.set(true);
        this.status.set(panelErrorMessage(error));
      });
  }
}
