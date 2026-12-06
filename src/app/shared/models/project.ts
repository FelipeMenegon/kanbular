export type ProjectColor = 'purple' | 'blue' | 'teal' | 'green' | 'orange' | 'pink';

export interface Project {
  id: string;
  name: string;
  color: ProjectColor;
  favorite: boolean;
  createdAt: string; // ISO, pra ordenar e sobreviver ao JSON do localStorage
}

// os gradientes de cada cor ficam no CSS ([data-color] nos cards e nas bolinhas)
export const PROJECT_COLORS: { value: ProjectColor; label: string }[] = [
  { value: 'purple', label: 'Roxo' },
  { value: 'blue', label: 'Azul' },
  { value: 'teal', label: 'Turquesa' },
  { value: 'green', label: 'Verde' },
  { value: 'orange', label: 'Laranja' },
  { value: 'pink', label: 'Rosa' },
];
