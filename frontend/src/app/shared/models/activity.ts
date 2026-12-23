import { PersonAvatar, ProjectColor } from './project';
import { Task } from './task';

// O que outra pessoa fez num quadro que você participa, como a API manda
// (GET /api/activities e o aviso ao vivo "ActivityAdded").

export interface ActivityUser {
  id: number;
  name: string;
  avatar: PersonAvatar;
}

export type ActivityType =
  | 'created'
  | 'moved'
  | 'edited'
  | 'priority'
  | 'attached'
  | 'assigned'
  | 'commented'
  | 'deleted';

export interface Activity {
  id: number;
  type: ActivityType;
  actor: ActivityUser;
  project: { id: number; name: string; color: ProjectColor };
  task: { id: number; title: string };
  // "moved": nome das colunas de origem e destino. "assigned": "to" é o nome
  // de quem ficou responsável
  from: string | null;
  to: string | null;
  // "priority": nova prioridade
  priority: Task['priority'] | null;
  createdAt: string; // ISO
  read: boolean;
}

// todos os tipos, na ordem em que aparecem em Configurações > Notificações
export const ACTIVITY_TYPES: readonly ActivityType[] = [
  'created',
  'moved',
  'edited',
  'priority',
  'attached',
  'assigned',
  'commented',
  'deleted',
];
