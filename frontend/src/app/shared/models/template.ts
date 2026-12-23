import { PersonAvatar, ProjectColor, ProjectStyle } from './project';
import { Task } from './task';

// Templates do Marketplace (iguais aos records de TemplateDtos.cs, na API)

export type TemplateCategory =
  | 'personal'
  | 'studies'
  | 'work'
  | 'health'
  | 'finance'
  | 'home'
  | 'creative'
  | 'other';

export type TemplateSort = 'popular' | 'likes' | 'newest';

// quem publicou ou comentou: só o que é público
export interface TemplateAuthor {
  name: string;
  avatar: PersonAvatar;
}

export interface TemplateCard {
  id: number;
  title: string;
  summary: string;
  category: TemplateCategory;
  color: ProjectColor;
  style: ProjectStyle;
  allowNewTasks: boolean; // false = quem usa só move e edita as tarefas que vieram
  createdAt: string;
  updatedAt: string;
  author: TemplateAuthor;
  official: boolean; // é do próprio Kanbular
  mine: boolean;
  likes: number;
  liked: boolean; // eu curti
  uses: number; // pessoas que já usaram
  comments: number;
  columns: { name: string; tasks: number }[];
}

export interface TemplateTask {
  title: string;
  description: string;
  priority: Task['priority'];
}

export interface TemplateColumn {
  key: string | null; // null = coluna nova: a API sorteia uma
  name: string;
  tasks: TemplateTask[];
}

export interface Template {
  card: TemplateCard;
  columns: TemplateColumn[];
}

// POST e PUT /api/templates: o template inteiro
export type SaveTemplate = Pick<
  TemplateCard,
  'title' | 'summary' | 'category' | 'color' | 'style' | 'allowNewTasks'
> & { columns: TemplateColumn[] };

export interface TemplateComment {
  id: number;
  text: string;
  createdAt: string;
  author: TemplateAuthor;
  canDelete: boolean;
}

export interface TemplateFilters {
  search: string;
  category: TemplateCategory | '';
  sort: TemplateSort;
  mine: boolean;
}

export const TEMPLATE_CATEGORIES: { value: TemplateCategory; label: string; icon: string }[] = [
  { value: 'personal', label: 'Vida pessoal', icon: 'self_improvement' },
  { value: 'studies', label: 'Estudos', icon: 'school' },
  { value: 'work', label: 'Trabalho', icon: 'work' },
  { value: 'health', label: 'Saúde', icon: 'favorite' },
  { value: 'finance', label: 'Finanças', icon: 'savings' },
  { value: 'home', label: 'Casa', icon: 'home' },
  { value: 'creative', label: 'Criatividade', icon: 'palette' },
  { value: 'other', label: 'Outros', icon: 'category' },
];

export const TEMPLATE_SORTS: { value: TemplateSort; label: string }[] = [
  { value: 'popular', label: 'Mais usados' },
  { value: 'likes', label: 'Mais curtidos' },
  { value: 'newest', label: 'Mais recentes' },
];

export const categoryOf = (value: TemplateCategory) =>
  TEMPLATE_CATEGORIES.find((c) => c.value === value) ?? TEMPLATE_CATEGORIES.at(-1)!;

export const usesLabel = (uses: number) =>
  uses === 0 ? 'Ninguém usou ainda' : uses === 1 ? '1 pessoa usou' : `${uses} pessoas usaram`;

export const likesLabel = (likes: number) => (likes === 1 ? '1 curtida' : `${likes} curtidas`);

export const PRIORITIES: { value: Task['priority']; label: string }[] = [
  { value: 'low', label: 'Baixa' },
  { value: 'medium', label: 'Média' },
  { value: 'high', label: 'Alta' },
];

export type ReportReason =
  | 'spam'
  | 'offensive'
  | 'sexual'
  | 'illegal'
  | 'copyright'
  | 'privacy'
  | 'other';

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'É propaganda ou spam' },
  { value: 'offensive', label: 'É ofensivo ou discriminatório' },
  { value: 'sexual', label: 'Tem conteúdo sexual' },
  { value: 'illegal', label: 'Incentiva algo ilegal ou perigoso' },
  { value: 'copyright', label: 'Copia o trabalho de outra pessoa' },
  { value: 'privacy', label: 'Mostra dados pessoais de alguém' },
  { value: 'other', label: 'Outro motivo' },
];

// os mesmos limites da API (TemplateRules.cs e TaskRules.cs)
export const TEMPLATE_LIMITS = {
  title: 60,
  summary: 300,
  tasks: 100,
  taskTitle: 100,
  description: 2000,
  comment: 500,
  commentsPage: 30,
  report: 500,
} as const;
