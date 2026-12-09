import { Component, HostListener, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TaskService } from '../../../../shared/services/task.service';
import { AttachmentService } from '../../../../shared/services/attachment.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { Task } from '../../../../shared/models/task';
import { Attachment } from '../../../../shared/models/attachment';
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

@Component({
  selector: 'app-taskdetail',
  imports: [FormsModule, AttachmentChip, DescriptionEditor],
  templateUrl: './taskdetail.html',
  styleUrl: './taskdetail.scss',
})
export class Taskdetail implements OnInit {
  private taskService = inject(TaskService);
  private attachmentService = inject(AttachmentService);
  private toast = inject(ToastService);
  private projects = inject(ProjectService);

  task = input.required<Task>();

  // anexos são salvos na hora (não esperam o botão Salvar)
  attachments = signal<Attachment[]>([]);
  uploadingCount = signal(0);

  readonly accept = ACCEPT_ATTRIBUTE;
  readonly maxFiles = MAX_FILES_PER_TASK;
  readonly maxFileSizeLabel = formatSize(MAX_FILE_SIZE);

  private descriptionEditor = viewChild(DescriptionEditor);

  title = '';
  description = '';
  priority: Task['priority'] = 'medium';
  status: Task['status'] = 'backlog';

  // as colunas do projeto da task; color vira data-col-color (a bolinha)
  readonly statuses = computed(() =>
    this.projects.columnsOf(this.task().projectId).map((c) => ({
      value: c.key,
      label: c.name,
      color: c.color,
    })),
  );

  readonly priorities: { value: Task['priority']; label: string }[] = [
    { value: 'low', label: 'Baixa' },
    { value: 'medium', label: 'Média' },
    { value: 'high', label: 'Alta' },
  ];

  ngOnInit() {
    this.reset();
    this.loadAttachments();
  }

  private loadAttachments() {
    this.attachmentService.list(this.task().id).subscribe({
      next: (attachments) => this.attachments.set(attachments),
      error: () => this.toast.error('Não foi possível carregar os anexos'),
    });
  }

  attachmentUrl(attachment: Attachment) {
    return this.attachmentService.url(attachment.id);
  }

  attachmentPreview(attachment: Attachment) {
    return isImage(attachment.fileName) ? this.attachmentService.url(attachment.id) : null;
  }

  get canAttach() {
    return this.attachments().length + this.uploadingCount() < MAX_FILES_PER_TASK;
  }

  onFileSelected(input: HTMLInputElement) {
    this.uploadFiles(Array.from(input.files ?? []));
    input.value = '';
  }

  private uploadFiles(files: File[]) {
    let room = MAX_FILES_PER_TASK - this.attachments().length - this.uploadingCount();
    const errors: string[] = [];

    for (const file of files) {
      const error = validateFile(file);
      if (error) {
        errors.push(error);
        continue;
      }
      if (room <= 0) {
        errors.push(`Limite de ${MAX_FILES_PER_TASK} anexos por tarefa`);
        break;
      }
      room--;

      this.uploadingCount.update((n) => n + 1);
      this.attachmentService.upload(this.task().id, file).subscribe({
        next: (attachment) => {
          this.uploadingCount.update((n) => n - 1);
          this.attachments.update((list) => [...list, attachment]);
        },
        error: () => {
          this.uploadingCount.update((n) => n - 1);
          this.toast.error(`Não foi possível anexar "${file.name}"`);
        },
      });
    }

    if (errors.length === 1) this.toast.error(errors[0]);
    else if (errors.length > 1) this.toast.error(`${errors.length} arquivos não foram anexados`);
  }

  removeAttachment(attachment: Attachment) {
    if (!confirm(`Remover o anexo "${attachment.fileName}"?`)) return;

    this.attachments.update((list) => list.filter((a) => a.id !== attachment.id));
    this.attachmentService.delete(attachment.id).subscribe({
      next: () => this.toast.success('Anexo removido'),
      error: () => {
        this.toast.error('Não foi possível remover o anexo');
        this.loadAttachments();
      },
    });
  }

  get currentStatus() {
    // coluna que não existe mais (não deveria acontecer): mostra a Key
    const status = this.task().status;
    return this.statuses().find((s) => s.value === status) ?? { value: status, label: status, color: 'gray' };
  }

  get createdAtLabel() {
    return new Date(this.task().createdAt).toLocaleString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  get createdAgo() {
    const days = Math.floor((Date.now() - new Date(this.task().createdAt).getTime()) / 86_400_000);
    if (days <= 0) return 'Hoje';
    if (days === 1) return 'Ontem';
    return `Há ${days} dias`;
  }

  get isDirty() {
    const task = this.task();
    return (
      this.title.trim() !== task.title ||
      this.description.trim() !== task.description ||
      this.priority !== task.priority ||
      this.status !== task.status
    );
  }

  // espera as imagens coladas na descrição terminarem de subir
  get canSave() {
    return this.isDirty && this.title.trim().length > 0 && !this.descriptionEditor()?.uploading();
  }

  reset() {
    const task = this.task();
    this.title = task.title;
    this.description = task.description;
    this.priority = task.priority;
    this.status = task.status;
  }

  @HostListener('document:keydown.escape')
  close() {
    this.taskService.closeModals();
  }

  @HostListener('document:keydown.control.enter')
  @HostListener('document:keydown.meta.enter')
  save() {
    if (!this.canSave) return;

    this.taskService.saveTask(this.task(), {
      title: this.title.trim(),
      description: this.description.trim(),
      priority: this.priority,
      status: this.status,
    });

    this.close();
  }

  // Ctrl+S salva, como no Word; o preventDefault impede o navegador de abrir
  // a janela de "Salvar página como"
  @HostListener('document:keydown.control.s', ['$event'])
  @HostListener('document:keydown.meta.s', ['$event'])
  saveWithShortcut(event: Event) {
    event.preventDefault();
    this.save();
  }

  // Enter no título não quebra linha, só sai do campo
  blurOnEnter(event: Event) {
    event.preventDefault();
    (event.target as HTMLElement).blur();
  }
}
