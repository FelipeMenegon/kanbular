export interface Task {
  id: number;
  projectId: number;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  status: string; // a Key da coluna em que a task está (BoardColumn.key)
  createdAt: Date;
  position: number;
}