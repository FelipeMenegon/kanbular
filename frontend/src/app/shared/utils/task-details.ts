import { BoardColumn, ProjectColor, PROJECT_COLORS } from '../models/project';

// A coluna que quer dizer "pronto": a Concluído de fábrica ou, se ela foi
// excluída, a última do quadro. null = uma coluna só não diz nada.
export function doneKey(columns: BoardColumn[]): string | null {
  if (columns.some((column) => column.key === 'done')) return 'done';
  return columns.length > 1 ? columns[columns.length - 1].key : null;
}

// A cor sai do nome: a mesma etiqueta tem a mesma cor em todo lugar, sem
// precisar escolher nem guardar nada.
export function labelColor(label: string): ProjectColor {
  let hash = 0;
  for (const char of label.toLowerCase()) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return PROJECT_COLORS[hash % PROJECT_COLORS.length].value;
}
