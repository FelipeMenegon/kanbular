import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TaskService } from '../../../../shared/services/task.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { Task } from '../../../../shared/models/task';
import { AttachmentChip } from '../attachment-chip/attachment-chip';
import { DescriptionEditor } from '../description-editor/description-editor';
import {
  ACCEPT_ATTRIBUTE,
  MAX_FILES_PER_TASK,
  MAX_FILE_SIZE,
  formatSize,
  isImage,
  validateFile,
} from '../../../../shared/utils/attachments';

interface PendingFile {
  id: number;
  file: File;
  previewUrl: string | null; // miniatura local das imagens (object URL)
}

@Component({
  selector: 'app-modaltask',
  imports: [FormsModule, AttachmentChip, DescriptionEditor],
  templateUrl: './modaltask.html',
  styleUrl: './modaltask.scss'
})
export class Modaltask implements AfterViewInit, OnDestroy {
  private toast = inject(ToastService);

  @ViewChild('titleInput') titleInput?: ElementRef<HTMLInputElement>;
  @ViewChild('descriptionEditor') descriptionEditor?: DescriptionEditor;

  title: string = '';
  description: string = '';
  priority: Task['priority'] = 'medium';

  // arquivos do botão "Anexar arquivo": sobem depois que a task é criada
  files = signal<PendingFile[]>([]);
  private nextFileId = 0;

  readonly accept = ACCEPT_ATTRIBUTE;
  readonly maxFiles = MAX_FILES_PER_TASK;
  readonly maxFileSizeLabel = formatSize(MAX_FILE_SIZE);

  readonly priorities: { value: Task['priority']; label: string }[] = [
    { value: 'low', label: 'Baixa' },
    { value: 'medium', label: 'Média' },
    { value: 'high', label: 'Alta' },
  ];

  constructor(public taskService: TaskService) {}

  ngAfterViewInit() {
    setTimeout(() => this.titleInput?.nativeElement.focus());
  }

  ngOnDestroy() {
    this.files().forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
  }

  @HostListener('document:keydown.escape')
  close() {
    this.taskService.closeModals();
  }

  submit() {
    const title = this.title.trim();
    if (!title || this.descriptionEditor?.uploading()) return;

    this.taskService.createTask(
      title,
      this.description.trim(),
      this.priority,
      this.files().map((f) => f.file),
    );
    this.close();
  }

  // Ctrl+S (como no Word) ou Ctrl+Enter criam a tarefa sem pegar o mouse;
  // o preventDefault impede o navegador de abrir "Salvar página como"
  @HostListener('document:keydown.control.s', ['$event'])
  @HostListener('document:keydown.meta.s', ['$event'])
  @HostListener('document:keydown.control.enter', ['$event'])
  @HostListener('document:keydown.meta.enter', ['$event'])
  submitWithShortcut(event: Event) {
    event.preventDefault();
    this.submit();
  }

  onFileSelected(input: HTMLInputElement) {
    this.addFiles(Array.from(input.files ?? []));
    input.value = ''; // permite escolher o mesmo arquivo de novo
  }

  removeFile(id: number) {
    const file = this.files().find((f) => f.id === id);
    if (file?.previewUrl) URL.revokeObjectURL(file.previewUrl);
    this.files.update((files) => files.filter((f) => f.id !== id));
  }

  private addFiles(incoming: File[]) {
    const errors: string[] = [];
    const accepted: PendingFile[] = [];
    let room = MAX_FILES_PER_TASK - this.files().length;

    for (const file of incoming) {
      const error = validateFile(file);
      if (error) {
        errors.push(error);
        continue;
      }
      if (room <= 0) {
        errors.push(`Limite de ${MAX_FILES_PER_TASK} anexos por tarefa`);
        break;
      }

      accepted.push({
        id: this.nextFileId++,
        file,
        previewUrl: isImage(file.name) ? URL.createObjectURL(file) : null,
      });
      room--;
    }

    if (accepted.length) this.files.update((files) => [...files, ...accepted]);

    if (errors.length === 1) this.toast.error(errors[0]);
    else if (errors.length > 1) this.toast.error(`${errors.length} arquivos não foram anexados`);
  }
}
