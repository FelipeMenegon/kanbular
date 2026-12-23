import { AfterViewInit, Component, ElementRef, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TaskService } from '../../../../shared/services/task.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { BackgroundClick } from '../../../../shared/directives/background-click';
import { Task } from '../../../../shared/models/task';
import { AttachmentChip } from '../attachment-chip/attachment-chip';
import { DescriptionEditor } from '../description-editor/description-editor';
import {
  ACCEPT_ATTRIBUTE,
  MAX_FILES_PER_TASK,
  MAX_FILE_SIZE,
  filesErrorMessage,
  formatSize,
  isImage,
  validateFile,
} from '../../../../shared/utils/attachments';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { t } from '../../../../shared/i18n/translate';

interface PendingFile {
  id: number;
  file: File;
  previewUrl: string | null; // miniatura local das imagens (object URL)
}

@Component({
  selector: 'app-modaltask',
  imports: [FormsModule, AttachmentChip, BackgroundClick, DescriptionEditor, Dialog, TranslatePipe],
  templateUrl: './modaltask.html',
  styleUrl: './modaltask.scss',
  // Ctrl+S (como no Word) ou Ctrl+Enter criam a tarefa sem pegar o mouse
  host: {
    '(document:keydown.escape)': 'close()',
    '(document:keydown.control.s)': 'submitWithShortcut($event)',
    '(document:keydown.meta.s)': 'submitWithShortcut($event)',
    '(document:keydown.control.enter)': 'submitWithShortcut($event)',
    '(document:keydown.meta.enter)': 'submitWithShortcut($event)',
  },
})
export class Modaltask implements AfterViewInit, OnDestroy {
  protected taskService = inject(TaskService);
  private projects = inject(ProjectService);
  private toast = inject(ToastService);

  private titleInput = viewChild.required<ElementRef<HTMLInputElement>>('titleInput');
  private descriptionEditor = viewChild.required(DescriptionEditor);

  readonly title = signal('');
  readonly description = signal('');
  readonly priority = signal<Task['priority']>('medium');
  readonly assigneeId = signal<number | null>(null);

  readonly people = computed(() => this.projects.active()?.people ?? []);

  // esperando a API responder
  readonly saving = signal(false);
  // a pergunta "Descartar tarefa?" está aberta
  readonly asking = signal(false);

  // já tem algo que daria pena de perder?
  private readonly isDirty = computed(
    () => !!(this.title().trim() || this.description().trim() || this.files().length),
  );

  // espera as imagens coladas terminarem de subir
  readonly canSubmit = computed(
    () => !!this.title().trim() && !this.saving() && !this.descriptionEditor().uploading(),
  );

  // arquivos do botão "Anexar arquivo": sobem depois que a task é criada
  files = signal<PendingFile[]>([]);
  private nextFileId = 0;

  readonly accept = ACCEPT_ATTRIBUTE;
  readonly maxFiles = MAX_FILES_PER_TASK;
  readonly maxFileSizeLabel = formatSize(MAX_FILE_SIZE);

  readonly priorities: { value: Task['priority']; label: string }[] = [
    { value: 'low', label: t('Baixa') },
    { value: 'medium', label: t('Média') },
    { value: 'high', label: t('Alta') },
  ];

  ngAfterViewInit() {
    setTimeout(() => this.titleInput().nativeElement.focus());
  }

  ngOnDestroy() {
    this.files().forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
  }

  // Esc, clique fora, "X" ou Cancelar: com algo escrito, pergunta antes
  close() {
    if (this.saving() || this.asking()) return; // a pergunta aberta cuida do próprio Esc
    if (this.isDirty()) this.asking.set(true);
    else this.taskService.closeModals();
  }

  discardAndClose() {
    this.taskService.closeModals();
  }

  // só fecha quando a API confirma: se falhar, o que foi escrito continua aqui
  async submit() {
    if (!this.canSubmit() || this.asking()) return;

    this.saving.set(true);
    const ok = await this.taskService.createTask(
      {
        title: this.title().trim(),
        description: this.description().trim(),
        priority: this.priority(),
        assigneeId: this.assigneeId(),
      },
      this.files().map((f) => f.file),
    );
    this.saving.set(false);
    if (ok) this.taskService.closeModals();
  }

  // o preventDefault impede o navegador de abrir "Salvar página como"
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
        errors.push(t('Limite de {max} anexos por tarefa', { max: MAX_FILES_PER_TASK }));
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

    if (errors.length) this.toast.error(filesErrorMessage(errors));
  }
}
