export type ProjectColor = 'purple' | 'blue' | 'teal' | 'green' | 'orange' | 'pink' | 'red';

export type ProjectStyle = 'gradient' | 'solid' | 'dashed';

// o que eu sou no projeto: quem criou, quem cuida junto ou quem participa
export type ProjectRole = 'owner' | 'admin' | 'member';

export interface Project {
  id: number;
  name: string;
  color: ProjectColor;
  style: ProjectStyle;
  favorite: boolean; // só meu: cada pessoa tem os próprios favoritos
  createdAt: string; // ISO, pra ordenar e sobreviver ao JSON do localStorage

  // o projeto principal: sempre o primeiro, com as 4 colunas padrão fixas.
  // Não pode ser excluído nem compartilhado.
  isMain: boolean;

  // criado pelo "Usar template" do Marketplace
  fromTemplate: boolean;

  // cópia de um template cujo criador não deixa criar tarefas: todos só movem e
  // editam as que vieram, e as colunas são fixas, até o dono da cópia destravar
  tasksLocked: boolean;

  // colunas do quadro, da esquerda pra direita
  columns: BoardColumn[];

  // o que EU posso fazer aqui
  role: ProjectRole;
  canInvite: boolean;
  blockedColumnIds: number[]; // colunas que eu só visualizo

  people: ProjectPerson[]; // todo mundo do projeto, o dono primeiro
  invites: PendingInvite[]; // convites sem resposta (só vêm pra quem pode convidar)
}

// O avatar de alguém, igual ao que a própria pessoa vê no perfil (AvatarResponse da API).
// Vai direto no <app-avatar>.
export interface PersonAvatar {
  initials: string; // do nome completo, que não vem junto
  color: ProjectColor;
  photo: string | null; // endereço da imagem
}

// uma pessoa do projeto. As permissões só vêm pra quem cuida das pessoas (dono e admins)
export interface ProjectPerson {
  userId: number;
  name: string; // nome público
  avatar: PersonAvatar;
  role: ProjectRole;
  since: string;
  canInvite: boolean;
  blockedColumnIds: number[];
}

export interface PendingInvite {
  id: number;
  userId: number;
  name: string;
  avatar: PersonAvatar;
  createdAt: string;
}

// PUT /api/projects/{id}/members/{userId}/permissions. Admin mexe em todas as
// colunas; "canInvite" só vale pra admin (membro comum nunca convida).
export interface MemberPermissions {
  isAdmin: boolean;
  canInvite: boolean;
  blockedColumnIds: number[];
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

// ordem das tasks na coluna. Fica salva no servidor: é a mesma pra todo mundo
export type ColumnSort = 'newest' | 'oldest' | 'manual';

export interface BoardColumn {
  id: number;
  projectId: number;
  // o que a task guarda em "status". Não muda ao renomear a coluna.
  key: string;
  name: string;
  color: ColumnColor;
  position: number;
  sort: ColumnSort;
}

// só quem cuida do projeto muda as colunas; as do principal e as de uma cópia
// travada são fixas
export function canEditColumns(project: Project) {
  return !project.isMain && !project.tasksLocked && project.role !== 'member';
}

export const MAX_COLUMN_NAME = 30; // ColumnRules.MaxNameLength no backend
export const MAX_COLUMNS = 10; // ColumnRules.MaxColumns no backend

// as 4 colunas padrão: os nomes servem quando o projeto da task não está
// carregado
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
