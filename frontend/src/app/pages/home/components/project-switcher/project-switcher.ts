import { Component, inject, signal } from '@angular/core';
import { Sheet } from '../../../../shared/components/sheet/sheet';
import { ProjectService } from '../../../../shared/services/project.service';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';

// O nome do projeto, no topo do quadro do celular: tocar nele troca de projeto. É o
// que o menu lateral faz no computador ("Aberto", "Favoritos" e "Recentes").
@Component({
  selector: 'app-project-switcher',
  imports: [Sheet, TranslatePipe],
  template: `
    <button type="button" class="current" aria-haspopup="dialog" (click)="open.set(true)">
      <span class="name">{{ projects.active()?.name }}</span>
      <span class="material-symbols-outlined" aria-hidden="true">expand_more</span>
      <span class="ui-sr-only" i18n>Trocar de projeto</span>
    </button>

    @if (open()) {
      <app-sheet [heading]="'Trocar de projeto' | t" (closed)="open.set(false)">
        @for (project of projects.sorted(); track project.id) {
          <button
            type="button"
            class="ui-option"
            [attr.aria-current]="project.id === projects.activeProjectId()"
            (click)="pick(project.id)"
          >
            <span
              class="cover project-cover"
              [attr.data-color]="project.color"
              [attr.data-style]="project.style"
              aria-hidden="true"
            >
              {{ project.name.charAt(0).toUpperCase() }}
            </span>
            <span class="ui-option-text">{{ project.name }}</span>
            @if (project.id === projects.activeProjectId()) {
              <span class="material-symbols-outlined" aria-hidden="true">check</span>
            }
          </button>
        }
      </app-sheet>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    .current {
      display: flex;
      align-items: center;
      gap: 2px;
      max-width: 100%;
      min-height: 40px;
      padding: 0 4px;

      font: inherit;
      letter-spacing: inherit;
      color: inherit;
      background: none;
      border: none;
      border-radius: 10px;
      cursor: pointer;

      &:active {
        background-color: var(--hover-overlay);
      }

      &:focus-visible {
        outline: 2px solid var(--accent-text);
      }

      .material-symbols-outlined {
        flex-shrink: 0;
        color: var(--text-muted);
      }
    }

    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .cover {
      display: grid;
      place-items: center;
      flex-shrink: 0;
      width: 36px;
      height: 36px;

      font-size: 15px;
      font-weight: 700;
      border-radius: 10px;
    }
  `,
})
export class ProjectSwitcher {
  readonly projects = inject(ProjectService);
  readonly open = signal(false);

  pick(id: number) {
    this.open.set(false);
    if (id !== this.projects.activeProjectId()) this.projects.setActive(id);
  }
}
