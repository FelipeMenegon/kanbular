import {
  AfterViewInit,
  Component,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CoverPicker } from '../../../../shared/components/cover-picker/cover-picker';
import { CoverPreview } from '../../../../shared/components/cover-preview/cover-preview';
import { Project, ProjectColor, ProjectStyle } from '../../../../shared/models/project';
import { ProjectService } from '../../../../shared/services/project.service';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';

const MAX_NAME_LENGTH = 60;

// Cria um projeto ou, com "project", edita o nome e a capa dele.
@Component({
  selector: 'app-new-project-modal',
  imports: [CoverPicker, CoverPreview, TranslatePipe],
  styleUrl: './new-project-modal.scss',
  templateUrl: './new-project-modal.html',
  host: {
    '(document:keydown.escape)': 'close()',
  },
})
export class NewProjectModal implements AfterViewInit {
  private projects = inject(ProjectService);
  private nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');

  readonly maxLength = MAX_NAME_LENGTH;

  readonly project = input<Project | null>(null);
  readonly closed = output<void>();

  // o id, e não o objeto: um aviso ao vivo troca o objeto e apagaria o que foi digitado
  readonly name = this.field((project) => project?.name ?? '');
  readonly color = this.field<ProjectColor>((project) => project?.color ?? 'purple');
  readonly style = this.field<ProjectStyle>((project) => project?.style ?? 'gradient');
  readonly saving = signal(false);

  ngAfterViewInit() {
    this.nameInput().nativeElement.focus();
  }

  private field<T>(from: (project: Project | null) => T) {
    return linkedSignal<number | null, T>({
      source: () => this.project()?.id ?? null,
      computation: () => from(this.project()),
    });
  }

  async submit(event: Event) {
    event.preventDefault();

    const name = this.name().trim();
    if (this.saving()) return;
    if (!name) {
      this.nameInput().nativeElement.focus();
      return;
    }

    const project = this.project();
    this.saving.set(true);
    const ok = project
      ? await this.projects.update(project.id, name, this.color(), this.style())
      : await this.projects.create(name, this.color(), this.style());
    this.saving.set(false);
    if (ok) this.close();
  }

  close() {
    if (!this.saving()) this.closed.emit();
  }
}
