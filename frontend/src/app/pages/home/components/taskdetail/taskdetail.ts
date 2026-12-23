import {
  Component,
  ElementRef,
  Injector,
  OnInit,
  WritableSignal,
  afterNextRender,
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
import { AttachmentService, uploadErrorMessage } from '../../../../shared/services/attachment.service';
import { ToastService } from '../../../../shared/services/toast.service';
import { ProjectService } from '../../../../shared/services/project.service';
import { ChecklistItem, Task } from '../../../../shared/models/task';
import { TaskFields, sameValue } from '../../../../shared/models/board-state';
import { Attachment } from '../../../../shared/models/attachment';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { FilterOption, FilterSelect } from '../../../../shared/components/filter-select/filter-select';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { BackgroundClick } from '../../../../shared/directives/background-click';
import { AttachmentChip } from '../attachment-chip/attachment-chip';
import { ChecklistEditor } from '../checklist-editor/checklist-editor';
import { DescriptionEditor } from '../description-editor/description-editor';
import { LabelEditor } from '../label-editor/label-editor';
import { TaskComments } from '../task-comments/task-comments';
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
import { language, locale, t } from '../../../../shared/i18n/translate';

// os campos que a pessoa edita aqui
type Draft = TaskFields & Pick<Task, 'status'>;
type Field = keyof Draft;

const FIELDS: readonly Field[] = [
  'title',
  'description',
  'priority',
  'status',
  'assigneeId',
  'labels',
  'checklist',
];

const FIELD_NAMES: Record<Field, string> = {
  title: t('o título'),
  description: t('a descrição'),
  priority: t('a prioridade'),
  status: t('a coluna'),
  assigneeId: t('o responsável'),
  labels: t('as etiquetas'),
  checklist: t('a checklist'),
};

const draftOf = (from: Draft): Draft =>
  Object.fromEntries(FIELDS.map((field) => [field, from[field]])) as unknown as Draft;

const EMPTY: Draft = {
  title: '',
  description: '',
  priority: 'medium',
  status: '',
  assigneeId: null,
  labels: [],
  checklist: [],
};

@Component({
  selector: 'app-taskdetail',
  imports: [
    FormsModule,
    AttachmentChip,
    Avatar,
    BackgroundClick,
    ChecklistEditor,
    DescriptionEditor,
    Dialog,
    FilterSelect,
    LabelEditor,
    TaskComments,
    TranslatePipe,
  ],
  templateUrl: './taskdetail.html',
  styleUrl: './taskdetail.scss',
  host: {
    '(document:keydown.escape)': 'close()',
    '(document:keydown.control.enter)': 'save()',
    '(document:keydown.meta.enter)': 'save()',
    '(document:keydown.control.s)': 'saveWithShortcut($event)',
    '(document:keydown.meta.s)': 'saveWithShortcut($event)',
  },
})
export class Taskdetail implements OnInit {
  private taskService = inject(TaskService);
  private attachmentService = inject(AttachmentService);
  private toast = inject(ToastService);
  private projects = inject(ProjectService);
  private board = inject(BoardService);
  private realtime = inject(RealtimeService);
  private injector = inject(Injector);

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
  private comments = viewChild(TaskComments);
  private checklistElement = viewChild<ChecklistEditor, ElementRef<HTMLElement>>(ChecklistEditor, {
    read: ElementRef,
  });

  // o que está escrito nos campos
  readonly title = signal('');
  readonly description = signal('');
  readonly priority = signal<Task['priority']>('medium');
  readonly status = signal<Task['status']>('');
  readonly assigneeId = signal<number | null>(null);
  readonly labels = signal<string[]>([]);
  readonly checklist = signal<ChecklistItem[]>([]);

  private readonly fields: { [F in Field]: WritableSignal<Draft[F]> } = {
    title: this.title,
    description: this.description,
    priority: this.priority,
    status: this.status,
    assigneeId: this.assigneeId,
    labels: this.labels,
    checklist: this.checklist,
  };

  // O valor de cada campo quando comecei a editar. Campo igual à base = não
  // mexi nele, então ele acompanha a task ao vivo. Só o que mudou é salvo.
  private readonly base = signal<Draft>(EMPTY);

  // campos que eu estou editando e outra pessoa mudou nesse meio tempo
  readonly conflicts = signal<ReadonlySet<Field>>(new Set());
  readonly conflictText = computed(() => {
    const names = FIELDS.filter((field) => this.conflicts().has(field)).map((field) => FIELD_NAMES[field]);
    return new Intl.ListFormat(locale).format(names); // "o título, a coluna e a descrição"
  });

  private readonly project = computed(
    () => this.projects.projects().find((p) => p.id === this.task().projectId) ?? null,
  );

  // quem pode ficar responsável
  readonly people = computed(() => this.project()?.people ?? []);
  readonly assignee = computed(() => this.people().find((p) => p.userId === this.assigneeId()) ?? null);
  readonly assignees = computed<FilterOption<number | null>[]>(() => [
    { value: null, label: t('Ninguém') },
    ...this.people().map((p) => ({ value: p.userId, label: p.name })),
  ]);

  // sem itens, a checklist é só um botão. Depois de aberta ela fica, mesmo que
  // a pessoa apague o último item: o campo não pode sumir debaixo dela
  readonly checklistOpen = signal(false);
  readonly showChecklist = computed(() => this.checklist().length > 0 || this.checklistOpen());

  // as etiquetas que o quadro já usa, em ordem alfabética
  readonly labelSuggestions = computed(() =>
    [...new Set(this.board.tasks().flatMap((task) => task.labels))].sort((a, b) => a.localeCompare(b, locale)),
  );

  readonly isAdmin = computed(() => this.project()?.role !== 'member');
  readonly canDelete = computed(() => !this.readOnly() && !this.project()?.tasksLocked);

  // colunas do projeto que eu só visualizo
  private readonly blockedKeys = computed(() => {
    const project = this.project();
    const blocked = new Set(project?.blockedColumnIds);
    return new Set(project?.columns.filter((c) => blocked.has(c.id)).map((c) => c.key));
  });

  // a task está numa coluna em que eu não posso mexer: dá pra ver, não pra mudar
  readonly readOnly = computed(() => this.blockedKeys().has(this.task().status));

  // quem mais está com ela aberta (ou arrastando)
  readonly busy = computed(() => this.board.busy().get(this.task().id) ?? null);

  // as colunas do projeto da task
  readonly statuses = computed<FilterOption<string>[]>(() =>
    this.projects.columnsOf(this.task().projectId).map((c) => ({
      value: c.key,
      label: c.name,
      disabled: this.blockedKeys().has(c.key),
    })),
  );

  readonly priorities: FilterOption<Task['priority']>[] = [
    { value: 'low', label: t('Baixa'), color: 'low' },
    { value: 'medium', label: t('Média'), color: 'medium' },
    { value: 'high', label: t('Alta'), color: 'high' },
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
    return Object.fromEntries(FIELDS.map((field) => [field, this.fields[field]()])) as unknown as Draft;
  }

  // Traz pros campos o que mudou na task:
  // - campo em que não mexi: mostra o valor novo;
  // - campo que estou editando: o meu texto fica, e aparece o aviso.
  // Chamado quando a task muda e a cada tecla (ver o caso da descrição).
  sync() {
    // Enquanto salva, a tela já mostra a task com as minhas mudanças. Se a API
    // recusar, elas voltam atrás: o meu texto precisa continuar aqui.
    if (this.saving()) return;

    const latest = draftOf(this.task());
    const mine = this.current();
    const base = { ...this.base() };
    const conflicts = new Set(this.conflicts());

    for (const field of FIELDS) {
      const touched = !sameValue(mine[field], base[field]);
      if (!touched) conflicts.delete(field);
      if (sameValue(latest[field], base[field])) continue;

      if (!touched) {
        // com o cursor dentro da descrição, trocar o texto faria o cursor
        // pular: espera sair do campo (se ela digitar, vira conflito)
        if (field === 'description' && this.isDescriptionFocused()) continue;
        this.setField(field, latest);
      } else if (!sameValue(latest[field], mine[field])) {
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
    (this.fields[field] as WritableSignal<unknown>).set(from[field]);
  }

  private isDescriptionFocused() {
    const element: HTMLElement | undefined = this.descriptionElement()?.nativeElement;
    return !!element?.contains(document.activeElement);
  }

  private loadAttachments() {
    this.attachmentService.list(this.task().id).subscribe({
      next: (attachments) => this.attachments.set(attachments),
      error: () => this.toast.error(t('Não foi possível carregar os anexos')),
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
        errors.push(t('Limite de {max} anexos por tarefa', { max: MAX_FILES_PER_TASK }));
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
        error: (error) => {
          this.uploadingCount.update((n) => n - 1);
          this.toast.error(uploadErrorMessage(file, error));
        },
      });
    }

    if (errors.length) this.toast.error(filesErrorMessage(errors));
  }

  removeAttachment(attachment: Attachment) {
    if (!confirm(t('Remover o anexo "{name}"?', { name: attachment.fileName }))) return;

    this.attachments.update((list) => list.filter((a) => a.id !== attachment.id));
    this.attachmentService.delete(attachment.id).subscribe({
      next: () => this.toast.success(t('Anexo removido')),
      error: (error) => {
        this.toast.error(this.projects.apiMessage(error, t('Não foi possível remover o anexo')));
        this.loadAttachments();
      },
    });
  }

  get createdAtLabel() {
    return new Date(this.task().createdAt).toLocaleString(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: language === 'pt-BR' ? '2-digit' : 'numeric',
      minute: '2-digit',
    });
  }

  // só os campos em que mexi (é o que o Salvar manda)
  readonly changes = computed<Partial<Draft>>(() => {
    const mine: Draft = {
      ...this.current(),
      title: this.title().trim(),
      description: this.description().trim(),
      // um item que a pessoa acabou de esvaziar some ao salvar
      checklist: this.checklist()
        .map((item) => ({ ...item, text: item.text.trim() }))
        .filter((item) => item.text),
    };
    const typed = this.current();
    const base = this.base();
    // typed: um espaço sobrando no texto salvo não conta como mudança minha
    const changed = FIELDS.filter((f) => !sameValue(typed[f], base[f]) && !sameValue(mine[f], base[f]));
    return Object.fromEntries(changed.map((f) => [f, mine[f]]));
  });

  readonly isDirty = computed(() => Object.keys(this.changes()).length > 0);

  // espera as imagens coladas na descrição terminarem de subir
  readonly canSave = computed(
    () =>
      this.isDirty() &&
      !this.readOnly() &&
      !this.saving() &&
      this.title().trim().length > 0 &&
      !this.descriptionEditor()?.uploading(),
  );

  reset() {
    const latest = draftOf(this.task());
    FIELDS.forEach((field) => this.setField(field, latest));
    this.base.set(latest);
    this.conflicts.set(new Set());
    this.checklistOpen.set(false);
  }

  // pergunta aberta por cima da janela
  readonly asking = signal<'discard' | 'delete' | null>(null);
  readonly saving = signal(false);
  readonly deleting = signal(false);

  // Esc, clique fora ou "X": com algo por salvar, pergunta antes de jogar fora
  close() {
    if (this.saving() || this.asking()) return; // a pergunta aberta cuida do próprio Esc
    this.commitTyping();
    const unsaved = (this.isDirty() && !this.readOnly()) || this.comments()?.hasDraft();
    if (unsaved) this.asking.set('discard');
    else this.taskService.closeModals();
  }

  // etiqueta ou item da checklist ainda no campo: eles entram na lista ao sair
  // do campo, e com o teclado (Esc, Ctrl+S) ninguém saiu
  private commitTyping() {
    (document.activeElement as HTMLElement | null)?.blur();
  }

  discardAndClose() {
    this.taskService.closeModals();
  }

  // A janela só fecha quando a API confirma. Se falhar, tudo que a pessoa
  // escreveu continua nos campos, pra tentar de novo.
  async save() {
    if (this.asking()) return;
    this.commitTyping();
    if (!this.canSave()) return;

    this.saving.set(true);
    const ok = await this.taskService.saveTask(this.task(), this.changes());
    this.saving.set(false);

    if (!ok) this.sync();
    else if (this.comments()?.hasDraft()) this.reset();
    else this.taskService.closeModals();
  }

  // some do quadro, e esta janela fecha junto
  async remove() {
    this.deleting.set(true);
    const ok = await this.taskService.deleteTask(this.task());
    this.deleting.set(false);
    if (!ok) this.asking.set(null);
  }

  // "Criar checklist": abre já com o cursor no campo do primeiro item
  createChecklist() {
    this.checklistOpen.set(true);
    afterNextRender(
      () => this.checklistElement()?.nativeElement.querySelector<HTMLInputElement>('.ui-input')?.focus(),
      { injector: this.injector },
    );
  }

  // Ctrl+S salva, como no Word; o preventDefault impede o navegador de abrir
  // a janela de "Salvar página como"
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
