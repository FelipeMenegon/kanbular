import { ProjectColor, PROJECT_COLORS } from '../models/project';

// A cor sai do nome: a mesma etiqueta tem a mesma cor em todo lugar, sem
// precisar escolher nem guardar nada.
export function labelColor(label: string): ProjectColor {
  let hash = 0;
  for (const char of label.toLowerCase()) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return PROJECT_COLORS[hash % PROJECT_COLORS.length].value;
}
