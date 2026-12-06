import { Task } from './task';

// Uma passagem da task por uma coluna (GET /api/tasks/events).
// fromStatus null = a task foi criada nesse momento, já em toStatus.
export interface TaskEvent {
  id: number;
  taskId: number;
  projectId: number;
  fromStatus: Task['status'] | null;
  toStatus: Task['status'];
  createdAt: string; // ISO
}
