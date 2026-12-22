import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs';
import { BoardService } from '../../../../shared/services/board.service';
import { RealtimeService } from '../../../../shared/services/realtime.service';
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

// os campos que a pessoa edita aqui
type Draft = Pick<Task, 'title' | 'description' | 'priority' | 'status'>;
type Field = keyof Draft;

const FIELDS: readonly Field[] = ['title', 'description', 'priority', 'status'];

const FIELD_NAMES: Record<Field, string> = {
  title: 'o título',
  description: 'a descrição',
  priority: 'a prioridade',
  status: 'a coluna',
};

const draftOf = ({ title, description, priority, status }: Task): Draft => ({
  title,
  description,
  priority,
  status,
});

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
  private board = inject(BoardService);
  private realtime = inject(RealtimeService);

  // sempre a versão mais nova: muda sozinha quando outra pessoa mexe na task
  task = input.required<Task>();

  // anexos são salvos na hora (não esperam o botão Salvar)
  attachments = signal<Attachment[]>([]);
  uploadingCount = signal(0);

  readonly accept = ACCEPT_ATTRIBUTE;
  readonly maxFiles = MAX_FILES_PER_TASK;
  readonly maxFileSizeLabel = formatSize(MAX_FILE_SIZE);

  private descriptionEditor = viewChild(DescriptionEditor);
  private descriptionElement = viewChild(DescriptionEditor, { read: ElementRef });

  // o que está escrito nos campos
  readonly title = signal('');
  readonly description = signal('');
  readonly priority = signal<Task['priority']>('medium');
  readonly status = signal<Task['status']>('');

  // O valor de cada campo quando comecei a editar. Campo igual à base = não
  // mexi nele, então ele acompanha a task ao vivo. Só o que mudou é salvo.
  private readonly base = signal<Draft>({ title: '', description: '', priority: 'medium', status: '' });

  // campos que eu estou editando e outra pessoa mudou nesse meio tempo
  readonly conflicts = signal<ReadonlySet<Field>>(new Set());
  readonly conflictText = computed(() => {
    const names = FIELDS.filter((field) => this.conflicts().has(field)).map((field) => FIELD_NAMES[field]);
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : (names[0] ?? '');
  });

  // colunas do projeto que eu só visualizo
  private readonly blockedKeys = computed(() => {
    const project = this.projects.projects().find((p) => p.id === this.task().projectId);
    const blocked = new Set(project?.blockedColumnIds);
    return new Set(project?.columns.filter((c) => blocked.has(c.id)).map((c) => c.key));
  });

  // a task está numa coluna em que eu não posso mexer: dá pra ver, não pra mudar
  readonly readOnly = computed(() => this.blockedKeys().has(this.task().status));

  // quem mais está com ela aberta (ou arrastando)
  readonly busy = computed(() => this.board.busy().get(this.task().id) ?? null);

  // as colunas do projeto da task
  readonly statuses = computed(() =>
    this.projects.columnsOf(this.task().projectId).map((c) => ({
      value: c.key,
      label: c.name,
      blocked: this.blockedKeys().has(c.key),
    })),
  );

  readonly priorities: { value: Task['priority']; label: string }[] = [
    { value: 'low', label: 'Baixa' },
    { value: 'medium', label: 'Média' },
    { value: 'high', label: 'Alta' },
  ];

  constructor() {
    // outra pessoa mudou a task enquanto ela está aberta aqui
    effect(() => {
      this.task();
      untracked(() => this.sync());
    });

    this.realtime
      .on('AttachmentsChanged')
      .pipe(
        filter((taskId) => taskId === this.task().id),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.loadAttachments());
  }

  ngOnInit() {
    this.reset();
    this.loadAttachments();
  }

  private current(): Draft {
    return {
      title: this.title(),
      description: this.description(),
      priority: this.priority(),
      status: this.status(),
    };
  }

  // Traz pros campos o que mudou na task:
  // - campo em que não mexi: mostra o valor novo;
  // - campo que estou editando: o meu texto fica, e aparece o aviso.
  // Chamado quando a task muda e a cada tecla (ver o caso da descrição).
  sync() {
    const latest = draftOf(this.task());
    const mine = this.current();
    const base = { ...this.base() };
    const conflicts = new Set(this.conflicts());

    for (const field of FIELDS) {
      const touched = mine[field] !== base[field];
      if (!touched) conflicts.delete(field);
      if (latest[field] === base[field]) continue;

      if (!touched) {
        // com o cursor dentro da descrição, trocar o texto faria o cursor
        // pular: espera sair do campo (se ela digitar, vira conflito)
        if (field === 'description' && this.isDescriptionFocused()) continue;
        this.setField(field, latest);
      } else if (latest[field] !== mine[field]) {
        conflicts.add(field);
      } else {
        conflicts.delete(field); // as duas escreveram a mesma coisa
      }
      base[field] = latest[field] as never;
    }

    this.base.set(base);
    this.conflicts.set(conflicts);
  }

  // desiste do que escrevi nos campos em conflito e fica com o da outra pessoa
  useTheirs() {
    const latest = draftOf(this.task());
    for (const field of this.conflicts()) this.setField(field, latest);
    this.base.update((base) => ({ ...base, ...latest }));
    this.conflicts.set(new Set());
  }

  private setField(field: Field, from: Draft) {
    switch (field) {
      case 'title':
        return this.title.set(from.title);
      case 'description':
        return this.description.set(from.description);
      case 'priority':
        return this.priority.set(from.priority);
      case 'status':
        return this.status.set(from.status);
    }
  }

  private isDescriptionFocused() {
    const element: HTMLElement | undefined = this.descriptionElement()?.nativeElement;
    return !!element?.contains(document.activeElement);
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
          // o aviso ao vivo pode ter recarregado a lista antes desta resposta
          this.attachments.update((list) =>
            list.some((a) => a.id === attachment.id) ? list : [...list, attachment],
          );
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
    return this.statuses().find((s) => s.value === status) ?? { value: status, label: status, blocked: false };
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

  // só os campos em que mexi (é o que o Salvar manda)
  readonly changes = computed<Partial<Draft>>(() => {
    const mine: Draft = {
      title: this.title().trim(),
      description: this.description().trim(),
      priority: this.priority(),
      status: this.status(),
    };
    const typed = this.current();
    const base = this.base();
    // typed: um espaço sobrando no texto salvo não conta como mudança minha
    const changed = FIELDS.filter((f) => typed[f] !== base[f] && mine[f] !== base[f]);
    return Object.fromEntries(changed.map((f) => [f, mine[f]]));
  });

  readonly isDirty = computed(() => Object.keys(this.changes()).length > 0);

  // espera as imagens coladas na descrição terminarem de subir
  readonly canSave = computed(
    () =>
      this.isDirty() &&
      !this.readOnly() &&
      this.title().trim().length > 0 &&
      !this.descriptionEditor()?.uploading(),
  );

  reset() {
    const latest = draftOf(this.task());
    FIELDS.forEach((field) => this.setField(field, latest));
    this.base.set(latest);
    this.conflicts.set(new Set());
  }

  @HostListener('document:keydown.escape')
  close() {
    this.taskService.closeModals();
  }

  @HostListener('document:keydown.control.enter')
  @HostListener('document:keydown.meta.enter')
  save() {
    if (!this.canSave()) return;

    this.taskService.saveTask(this.task(), this.changes());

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
