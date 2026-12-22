import { Component, input, model } from '@angular/core';

let nextId = 0;

// Uma permissão com explicação e chave ("Tornar admin", "Pode convidar
// pessoas"), embaixo das colunas
@Component({
  selector: 'app-permission-toggle',
  template: `
    <div>
      <h3 [id]="id + '-label'">{{ label() }}</h3>
      <p [id]="id + '-help'">{{ help() }}</p>
    </div>
    <label class="ui-switch">
      <input
        #box
        type="checkbox"
        role="switch"
        [attr.aria-labelledby]="id + '-label'"
        [attr.aria-describedby]="id + '-help'"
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
export class PermissionToggle {
  readonly label = input.required<string>();
  readonly help = input.required<string>();
  readonly checked = model.required<boolean>();

  protected readonly id = `permission-${nextId++}`;
}
