import { Component, model } from '@angular/core';

// "Tornar admin": o texto e a chave, embaixo das colunas
@Component({
  selector: 'app-admin-toggle',
  template: `
    <div>
      <h3 id="admin-label">Tornar admin</h3>
      <p id="admin-help">Mexe em tudo, edita permissões e remove pessoas.</p>
    </div>
    <label class="ui-switch">
      <input
        #box
        type="checkbox"
        role="switch"
        aria-labelledby="admin-label"
        aria-describedby="admin-help"
        [checked]="checked()"
        (change)="checked.set(box.checked)"
      />
      <span class="ui-switch-track" aria-hidden="true"><span class="ui-switch-thumb"></span></span>
    </label>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;

      padding: 14px 16px;
      background-color: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 12px;
    }

    h3 {
      font-size: 14px;
      font-weight: 600;
      line-height: 1.35;
    }

    p {
      margin-top: 2px;
      font-size: 13px;
      line-height: 1.35;
      color: var(--text-muted);
    }
  `,
})
export class AdminToggle {
  readonly checked = model.required<boolean>();
}
