export interface Attachment {
  id: number;
  taskId: number | null;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
}
