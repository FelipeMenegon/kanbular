export interface ChecklistItem {
  text: string;
  done: boolean;
}

export interface Task {
  id: number;
  projectId: number;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  status: string; // a Key da coluna em que a task está (BoardColumn.key)
  createdAt: Date;
  position: number;
  assigneeId: number | null; // alguém de Project.people
  labels: string[];
  checklist: ChecklistItem[];
}

// os mesmos limites do backend (TaskRules)
export const MAX_LABELS = 5;
export const MAX_LABEL_LENGTH = 24;
export const MAX_CHECKLIST_ITEMS = 50;
export const MAX_CHECKLIST_TEXT = 200;
export const MAX_COMMENT_LENGTH = 2000;
