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

// cor guardada em cada coluna no backend (ColumnRules.Colors). A tela não
// mostra mais cor nas colunas; as novas são criadas como "gray".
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
