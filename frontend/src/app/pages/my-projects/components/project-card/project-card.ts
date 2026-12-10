import { Component, input, output, signal } from '@angular/core';
import { Project } from '../../../../shared/models/project';

// Quadro na grade de "Meus Projetos": capa colorida com o nome, estrela de
// favorito e lixeira (que pede confirmação no próprio card).
@Component({
  selector: 'app-project-card',
  styleUrl: './project-card.scss',
  templateUrl: './project-card.html',
  host: {
    class: 'project-cover',
    '[attr.data-color]': 'project().color',
    '[attr.data-style]': 'project().style',
    '[class.confirming]': 'confirming()',
    '(keydown.escape)': 'confirming.set(false)',
  },
})
export class ProjectCard {
  readonly project = input.required<Project>();
  readonly active = input(false);

  readonly opened = output<void>();
  readonly favoriteToggled = output<void>();
  readonly removed = output<void>();

  readonly confirming = signal(false);
}
