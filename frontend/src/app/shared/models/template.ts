import { PersonAvatar, ProjectColor, ProjectStyle } from './project';
import { Task } from './task';
import { t } from '../i18n/translate';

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
  { value: 'personal', label: t('Vida pessoal'), icon: 'self_improvement' },
  { value: 'studies', label: t('Estudos'), icon: 'school' },
  { value: 'work', label: t('Trabalho'), icon: 'work' },
  { value: 'health', label: t('Saúde'), icon: 'favorite' },
  { value: 'finance', label: t('Finanças'), icon: 'savings' },
  { value: 'home', label: t('Casa'), icon: 'home' },
  { value: 'creative', label: t('Criatividade'), icon: 'palette' },
  { value: 'other', label: t('Outros'), icon: 'category' },
];

export const TEMPLATE_SORTS: { value: TemplateSort; label: string }[] = [
  { value: 'popular', label: t('Mais usados') },
  { value: 'likes', label: t('Mais curtidos') },
  { value: 'newest', label: t('Mais recentes') },
];

export const categoryOf = (value: TemplateCategory) =>
  TEMPLATE_CATEGORIES.find((c) => c.value === value) ?? TEMPLATE_CATEGORIES.at(-1)!;

export const usesLabel = (uses: number) =>
  uses === 0 ? t('Ninguém usou ainda') : uses === 1 ? t('1 pessoa usou') : t('{count} pessoas usaram', { count: uses });

export const likesLabel = (likes: number) => (likes === 1 ? t('1 curtida') : t('{count} curtidas', { count: likes }));

export const PRIORITIES: { value: Task['priority']; label: string }[] = [
  { value: 'low', label: t('Baixa') },
  { value: 'medium', label: t('Média') },
  { value: 'high', label: t('Alta') },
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
  { value: 'spam', label: t('É propaganda ou spam') },
  { value: 'offensive', label: t('É ofensivo ou discriminatório') },
  { value: 'sexual', label: t('Tem conteúdo sexual') },
  { value: 'illegal', label: t('Incentiva algo ilegal ou perigoso') },
  { value: 'copyright', label: t('Copia o trabalho de outra pessoa') },
  { value: 'privacy', label: t('Mostra dados pessoais de alguém') },
  { value: 'other', label: t('Outro motivo') },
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
