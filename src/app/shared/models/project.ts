export type ProjectColor = 'purple' | 'blue' | 'teal' | 'green' | 'orange' | 'pink' | 'red';

export type ProjectStyle = 'gradient' | 'solid' | 'dashed';

export interface Project {
  id: number;
  name: string;
  color: ProjectColor;
  style: ProjectStyle;
  favorite: boolean;
  createdAt: string; // ISO, pra ordenar e sobreviver ao JSON do localStorage

  // o projeto principal: sempre o primeiro, com as 4 colunas padrão fixas.
  // Não pode ser excluído e é o único que entra nas estatísticas.
  isMain: boolean;

  // colunas do quadro, da esquerda pra direita
  columns: BoardColumn[];
}

// cores das colunas (os valores ficam no CSS: styles/_column-colors.scss),
// na ordem do arco-íris, com o cinza (neutro) primeiro
export type ColumnColor =
  | 'gray'
  | 'red'
  | 'amber'
  | 'green'
  | 'teal'
  | 'blue'
  | 'purple'
  | 'pink';

export interface BoardColumn {
  id: number;
  projectId: number;
  // o que a task guarda em "status". Não muda ao renomear a coluna.
  key: string;
  name: string;
  color: ColumnColor;
  position: number;
}

// na ordem do arco-íris, com o cinza (neutro) primeiro
export const COLUMN_COLORS: { value: ColumnColor; label: string }[] = [
  { value: 'gray', label: 'Cinza' },
  { value: 'red', label: 'Vermelho' },
  { value: 'amber', label: 'Amarelo' },
  { value: 'green', label: 'Verde' },
  { value: 'teal', label: 'Turquesa' },
  { value: 'blue', label: 'Azul' },
  { value: 'purple', label: 'Roxo' },
  { value: 'pink', label: 'Rosa' },
];

type ColumnColorOption = { value: ColumnColor; label: string };

// O nome guardado na coluna (blue, amber...) não muda, mas a cor que ele
// mostra depende da paleta (Configurações > Aparência; styles/_column-colors.scss).
// Por isso o seletor de cor muda a ordem e os nomes conforme a paleta:
const PALETTE_OPTIONS: Record<string, ColumnColorOption[]> = {
  // "Tema": todas viram vizinhas da cor de destaque. Na ordem do círculo das
  // cores, com a própria cor de destaque no meio.
  theme: [
    { value: 'gray', label: 'Neutro' },
    { value: 'purple', label: 'Vizinha 1' },
    { value: 'red', label: 'Vizinha 2' },
    { value: 'blue', label: 'Vizinha 3' },
    { value: 'green', label: 'Cor de destaque' },
    { value: 'amber', label: 'Vizinha 4' },
    { value: 'teal', label: 'Vizinha 5' },
    { value: 'pink', label: 'Vizinha 6' },
  ],
  // "Neutro": as 4 das colunas padrão viram cinzas, do mais claro ao mais escuro
  neutral: [
    { value: 'gray', label: 'Cinza claro' },
    { value: 'blue', label: 'Cinza médio' },
    { value: 'amber', label: 'Cinza escuro' },
    { value: 'green', label: 'Cinza forte' },
    ...COLUMN_COLORS.filter((c) => !['gray', 'blue', 'amber', 'green'].includes(c.value)),
  ],
};

export function columnColorOptions(palette: string): ColumnColorOption[] {
  return PALETTE_OPTIONS[palette] ?? COLUMN_COLORS;
}

export const MAX_COLUMN_NAME = 30; // ColumnRules.MaxNameLength no backend
export const MAX_COLUMNS = 10; // ColumnRules.MaxColumns no backend

// as 4 colunas padrão: os nomes servem quando o projeto da task não está
// carregado (ex.: notificações de exemplo)
export const DEFAULT_COLUMN_NAMES: Record<string, string> = {
  backlog: 'Backlog',
  todo: 'A Fazer',
  'in-progress': 'Em Andamento',
  done: 'Concluído',
};

export const DEFAULT_COLUMN_COLORS: Record<string, ColumnColor> = {
  backlog: 'gray',
  todo: 'blue',
  'in-progress': 'amber',
  done: 'green',
};

// as cores e estilos ficam no CSS (styles/_project-colors.scss)
export const PROJECT_COLORS: { value: ProjectColor; label: string }[] = [
  { value: 'purple', label: 'Roxo' },
  { value: 'blue', label: 'Azul' },
  { value: 'teal', label: 'Turquesa' },
  { value: 'green', label: 'Verde' },
  { value: 'orange', label: 'Laranja' },
  { value: 'pink', label: 'Rosa' },
  { value: 'red', label: 'Vermelho' },
];

export const PROJECT_STYLES: { value: ProjectStyle; label: string }[] = [
  { value: 'gradient', label: 'Degradê' },
  { value: 'solid', label: 'Cor sólida' },
  { value: 'dashed', label: 'Tracejado' },
];
