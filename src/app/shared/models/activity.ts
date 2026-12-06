import { ProjectColor } from './project';
import { Task } from './task';

// Rascunho: enquanto não existe login, os usuários e as atividades são de
// exemplo (ver NotificationService). O formato já pensa no que o backend
// vai mandar quando outra pessoa mexer num quadro que você participa.

export interface ActivityUser {
  id: string;
  name: string;
}

export type ActivityType =
  | 'created'
  | 'moved'
  | 'edited'
  | 'priority'
  | 'commented'
  | 'attached'
  | 'deleted';

export interface Activity {
  id: number;
  type: ActivityType;
  actor: ActivityUser;
  project: { id: number; name: string; color: ProjectColor };
  task: { id: number; title: string };
  // "moved": colunas de origem e destino
  from?: Task['status'];
  to?: Task['status'];
  // "priority": nova prioridade
  priority?: Task['priority'];
  // "commented": trecho do comentário
  excerpt?: string;
  createdAt: string; // ISO
}

// todos os tipos, na ordem em que aparecem em Configurações > Notificações
export const ACTIVITY_TYPES: readonly ActivityType[] = [
  'created',
  'moved',
  'edited',
  'priority',
  'commented',
  'attached',
  'deleted',
];
