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

// Nas paletas "Tema" e "Neutro" (Configurações > Aparência), cinza, azul,
// amarelo e verde viram tons de uma cor só (styles/_column-colors.scss). Aí o
// seletor mostra esses quatro primeiro, do mais claro ao mais forte, com nomes
// de tom em vez do nome da cor.
const TONE_LABELS: Partial<Record<ColumnColor, string>> = {
  gray: 'Tom neutro',
  blue: 'Tom claro',
  amber: 'Tom médio',
  green: 'Tom forte',
};

export function columnColorOptions(toned: boolean): { value: ColumnColor; label: string }[] {
  if (!toned) return COLUMN_COLORS;

  const tones = (Object.keys(TONE_LABELS) as ColumnColor[]).map((value) => ({
    value,
    label: TONE_LABELS[value]!,
  }));
  return [...tones, ...COLUMN_COLORS.filter((c) => !(c.value in TONE_LABELS))];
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
