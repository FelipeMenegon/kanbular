import { t } from '../i18n/translate';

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
  // editam as que vieram, e as colunas são fixas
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

// as 4 colunas padrão, no idioma da página: os nomes servem quando o projeto da
// task não está carregado
export const DEFAULT_COLUMN_NAMES: Record<string, string> = {
  backlog: t('Backlog'),
  todo: t('A Fazer'),
  'in-progress': t('Em Andamento'),
  done: t('Concluído'),
};

// as cores e estilos ficam no CSS (styles/_project-colors.scss)
export const PROJECT_COLORS: { value: ProjectColor; label: string }[] = [
  { value: 'purple', label: t('Roxo') },
  { value: 'blue', label: t('Azul') },
  { value: 'teal', label: t('Turquesa') },
  { value: 'green', label: t('Verde') },
  { value: 'orange', label: t('Laranja') },
  { value: 'pink', label: t('Rosa') },
  { value: 'red', label: t('Vermelho') },
];

export const PROJECT_STYLES: { value: ProjectStyle; label: string }[] = [
  { value: 'gradient', label: t('Degradê') },
  { value: 'solid', label: t('Cor sólida') },
  { value: 'dashed', label: t('Tracejado') },
];

// ---------- os nomes que o próprio Kanbular dá ----------
//
// O banco guarda em português o nome do projeto principal e o das 4 colunas
// padrão, qualquer que seja o idioma de quem criou. Quem ainda não renomeou vê a
// tradução; o nome que a pessoa escreveu aparece sempre como ela escreveu.

const MAIN_PROJECT = 'Principal';
const FACTORY_COLUMNS: Record<string, string> = {
  backlog: 'Backlog',
  todo: 'A Fazer',
  'in-progress': 'Em Andamento',
  done: 'Concluído',
};

export function localColumn<T extends { key: string; name: string }>(column: T): T {
  return column.name === FACTORY_COLUMNS[column.key]
    ? { ...column, name: DEFAULT_COLUMN_NAMES[column.key] }
    : column;
}

// só o nome, sem saber de qual coluna é (as notificações guardam assim)
export function localColumnName(name: string | null): string | null {
  const key = Object.keys(FACTORY_COLUMNS).find((k) => FACTORY_COLUMNS[k] === name);
  return key ? DEFAULT_COLUMN_NAMES[key] : name;
}

export function localProject(project: Project): Project {
  const name = project.isMain && project.name === MAIN_PROJECT ? t('Principal') : project.name;
  return { ...project, name, columns: project.columns.map(localColumn) };
}

// o caminho de volta: salvar a cor do principal não pode gravar o nome traduzido
export function savedProjectName(name: string, project?: Project): string {
  return project?.isMain && name === t('Principal') ? MAIN_PROJECT : name;
}
