import {
  SaveTemplate,
  TEMPLATE_LIMITS,
  TemplateCategory,
  TemplateColumn,
  TemplateTask,
} from '../../../shared/models/template';
import { DEFAULT_COLUMN_NAMES } from '../../../shared/models/project';
import { t } from '../../../shared/i18n/translate';

// O quadro enquanto está sendo montado. Os ids só existem aqui, pra tela saber
// quem é quem ao arrastar: a API recebe as listas na ordem certa, sem eles.
// Toda função devolve um quadro novo, sem mexer no que recebeu.

export interface DraftTask extends TemplateTask {
  id: number;
}

export interface DraftColumn {
  id: number;
  key: string | null;
  name: string;
  tasks: DraftTask[];
}

let nextId = 1;

export const newColumn = (name: string, key: string | null = null): DraftColumn => ({
  id: nextId++,
  key,
  name,
  tasks: [],
});

export const newTask = (title: string): DraftTask => ({
  id: nextId++,
  title,
  description: '',
  priority: 'medium',
});

// um template novo começa com as 4 colunas de todo projeto
export const defaultColumns = () =>
  Object.entries(DEFAULT_COLUMN_NAMES).map(([key, name]) => newColumn(name, key));

export const toDraft = (columns: TemplateColumn[]): DraftColumn[] =>
  columns.map((column) => ({
    id: nextId++,
    key: column.key,
    name: column.name,
    tasks: column.tasks.map((task) => ({ ...task, id: nextId++ })),
  }));

export const fromDraft = (columns: DraftColumn[]): TemplateColumn[] =>
  columns.map(({ key, name, tasks }) => ({
    key,
    name: name.trim(),
    tasks: tasks.map(({ title, description, priority }) => ({
      title: title.trim(),
      description: description.trim(),
      priority,
    })),
  }));

export const changeColumn = (
  columns: DraftColumn[],
  id: number,
  change: (column: DraftColumn) => Partial<DraftColumn>,
) => columns.map((column) => (column.id === id ? { ...column, ...change(column) } : column));

export function moveColumn(columns: DraftColumn[], id: number, step: -1 | 1): DraftColumn[] {
  const from = columns.findIndex((c) => c.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= columns.length) return columns;

  const next = [...columns];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

// tira a tarefa de onde estiver e põe na coluna, nesta posição (sem ela, no fim)
export function placeTask(
  columns: DraftColumn[],
  task: DraftTask,
  columnId: number,
  index = Infinity,
): DraftColumn[] {
  return columns.map((column) => {
    const tasks = column.tasks.filter((t) => t.id !== task.id);
    if (column.id === columnId) tasks.splice(Math.min(index, tasks.length), 0, task);
    else if (tasks.length === column.tasks.length) return column;
    return { ...column, tasks };
  });
}

export const removeTask = (columns: DraftColumn[], id: number) =>
  columns.map((column) => ({ ...column, tasks: column.tasks.filter((t) => t.id !== id) }));

export const countTasks = (columns: DraftColumn[]) =>
  columns.reduce((total, column) => total + column.tasks.length, 0);

export type DraftErrors = Partial<Record<'title' | 'summary' | 'category' | 'columns', string>>;

// o que falta pra publicar. Os tamanhos máximos já são segurados pelos campos.
export function validateDraft(
  draft: Omit<SaveTemplate, 'category' | 'columns'> & { category: TemplateCategory | '' },
  columns: DraftColumn[],
): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = t('Dê um título ao template');
  if (!draft.summary.trim()) errors.summary = t('Conte em poucas palavras para que serve');
  if (!draft.category) errors.category = t('Escolha uma categoria');

  if (!columns.length) errors.columns = t('O template precisa ter pelo menos uma coluna');
  else if (columns.some((c) => !c.name.trim())) errors.columns = t('Dê um nome a todas as colunas');
  else if (!countTasks(columns)) errors.columns = t('Adicione pelo menos uma tarefa');
  else if (countTasks(columns) > TEMPLATE_LIMITS.tasks) {
    errors.columns = t('Um template pode ter até {max} tarefas', { max: TEMPLATE_LIMITS.tasks });
  }
  return errors;
}
