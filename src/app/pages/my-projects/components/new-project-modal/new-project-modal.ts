import { AfterViewInit, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { PROJECT_COLORS, ProjectColor } from '../../../../shared/models/project';
import { ProjectService } from '../../../../shared/services/project.service';
import { ToastService } from '../../../../shared/services/toast.service';

const MAX_NAME_LENGTH = 60;

@Component({
  selector: 'app-new-project-modal',
  styleUrl: './new-project-modal.scss',
  templateUrl: './new-project-modal.html',
  host: {
    '(document:keydown.escape)': 'close()',
  },
})
export class NewProjectModal implements AfterViewInit {
  private projects = inject(ProjectService);
  private toast = inject(ToastService);
  private nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');

  readonly colors = PROJECT_COLORS;
  readonly maxLength = MAX_NAME_LENGTH;

  readonly name = signal('');
  readonly color = signal<ProjectColor>('purple');

  ngAfterViewInit() {
    this.nameInput().nativeElement.focus();
  }

  submit(event: Event) {
    event.preventDefault();

    const name = this.name().trim();
    if (!name) {
      this.nameInput().nativeElement.focus();
      return;
    }

    this.projects.create(name, this.color());
    this.toast.success('Projeto criado');
    this.close();
  }

  close() {
    this.projects.closeCreate();
  }
}
