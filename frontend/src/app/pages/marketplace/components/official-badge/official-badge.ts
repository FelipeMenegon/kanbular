import { Component, input } from '@angular/core';

// Quem assina os templates do próprio Kanbular: o logo, o nome e o selo. O selo
// importa porque qualquer pessoa pode escolher "Kanbular" como nome público.
@Component({
  selector: 'app-official-badge',
  template: `
    <img src="assets/logos/logo-mini.png" alt="" [width]="size()" [height]="size()" />
    <span>Kanbular</span>
    <span class="seal">
      <span class="material-symbols-outlined" aria-hidden="true">verified</span>
      <ng-container i18n>Oficial</ng-container>
    </span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }

    .seal {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 2px 8px 2px 5px;

      font-size: 11px;
      font-weight: 600;
      color: var(--text);
      background-color: var(--chip);
      border-radius: 999px;
    }

    .material-symbols-outlined {
      font-size: 14px;
      font-variation-settings: 'FILL' 1;
      color: var(--accent-text);
    }
  `,
})
export class OfficialBadge {
  readonly size = input(22);
}
