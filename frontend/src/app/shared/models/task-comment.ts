import { PersonAvatar } from './project';

// GET /api/tasks/{id}/comments, do mais antigo pro mais novo
export interface TaskComment {
  id: number;
  text: string;
  createdAt: string; // ISO
  // userId null = a pessoa excluiu a conta
  author: { userId: number | null; name: string; avatar: PersonAvatar };
}
