import { encode } from 'uqr';
import { PersonAvatar } from './project';

// uma pessoa nas listas de colaboração (igual ao CollabPersonResponse da API)
export interface CollabPerson {
  requestId: number; // id do pedido: usado pra aceitar, recusar ou desfazer
  userId: number;
  name: string; // nome público
  avatar: PersonAvatar;
  since: string; // quando pediu (pendente) ou quando aceitou (colaborador)
  projects: SharedProject[]; // projetos em que vocês dois estão (vazio nos pedidos)
}

// um projeto em comum com o colaborador (igual ao SharedProjectResponse da API)
export interface SharedProject {
  id: number;
  name: string;
  color: string;
  style: string;
  mine: boolean; // true = eu sou o dono
  owner: string; // nome público do dono (pode ser uma terceira pessoa)
  memberSince: string | null; // quando o colaborador entrou; null = ele é o dono
  // só vêm nos meus projetos:
  isAdmin: boolean;
  blockedColumnIds: number[]; // colunas em que ele não pode mexer
}

export interface CollabOverview {
  collaborators: CollabPerson[];
  received: CollabPerson[]; // pedidos que chegaram pra mim
  sent: CollabPerson[]; // pedidos que eu mandei e ainda não aceitaram
}

// GET /api/invites: alguém quer que eu entre num projeto
export interface ProjectInvite {
  id: number;
  projectId: number;
  projectName: string;
  color: string;
  style: string;
  inviterId: number;
  inviter: string; // nome público de quem convidou
  inviterAvatar: PersonAvatar;
  createdAt: string;
}

// GET /api/collaborators/invite/{code}: de quem é o código
export interface CodeOwner {
  name: string;
  avatar: PersonAvatar;
}

export const EMPTY_OVERVIEW: CollabOverview = { collaborators: [], received: [], sent: [] };

export const COLLAB_CODE_LENGTH = 8;

// " 7x3q-9mka " -> "7X3Q9MKA" (a API faz o mesmo; aqui é pra montar o link)
export function normalizeCode(code: string) {
  return code
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, COLLAB_CODE_LENGTH);
}

// "7X3Q9MKA" -> "7X3Q-9MKA": o traço só deixa mais fácil de ler e ditar
export function formatCode(code: string) {
  return code.length === COLLAB_CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

// Desenho do QR code como um único caminho SVG. O encode() devolve uma grade
// de verdadeiro/falso (quadradinho escuro ou claro); cada escuro vira um
// "quadrado de 1x1" no caminho. size = largura da grade, pro viewBox do <svg>.
export function qrPath(text: string): { path: string; size: number } {
  const { data, size } = encode(text, { ecc: 'M', border: 2 });
  let path = '';
  data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x} ${y}h1v1h-1z`;
    }),
  );
  return { path, size };
}
