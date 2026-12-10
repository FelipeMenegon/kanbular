import { Component, inject } from '@angular/core';
import {
  AccentColor,
  ColumnPalette,
  ThemePreference,
  ThemeService,
} from '../../../../shared/services/theme.service';
import { SettingsDraft } from '../../settings-draft';
import { AppPreview } from '../app-preview/app-preview';
import { ThemeIcon } from '../../../../shared/components/theme-icon/theme-icon';

const THEMES: { value: ThemePreference; label: string; hint: string }[] = [
  { value: 'light', label: 'Claro', hint: 'Fundo branco' },
  { value: 'dark', label: 'Escuro', hint: 'Fundo preto, cansa menos à noite' },
  { value: 'system', label: 'Sistema', hint: 'Segue o seu computador' },
];

const ACCENTS: { value: AccentColor; label: string }[] = [
  { value: 'purple', label: 'Roxo' },
  { value: 'blue', label: 'Azul' },
  { value: 'teal', label: 'Turquesa' },
  { value: 'green', label: 'Verde' },
  { value: 'orange', label: 'Laranja' },
  { value: 'pink', label: 'Rosa' },
  { value: 'red', label: 'Vermelho' },
];

// predefinições das cores das colunas (styles/_column-colors.scss)
const PALETTES: { value: ColumnPalette; label: string; hint: string }[] = [
  { value: 'theme', label: 'Tema', hint: 'Cores vizinhas da cor de destaque' },
  { value: 'neutral', label: 'Neutro', hint: 'Só cinzas, o mais discreto' },
  { value: 'soft', label: 'Suave', hint: 'Cores diferentes, mais apagadas' },
  { value: 'vivid', label: 'Colorido', hint: 'Uma cor forte pra cada coluna' },
];

// as 4 colunas padrão, pra mostrar as bolinhas de cada paleta
const SAMPLE_COLORS = ['gray', 'blue', 'amber', 'green'];

@Component({
  selector: 'app-appearance-settings',
  imports: [AppPreview, ThemeIcon],
  templateUrl: './appearance-settings.html',
  styleUrl: './appearance-settings.scss',
})
export class AppearanceSettings {
  readonly draft = inject(SettingsDraft);

  // tema que o computador usa agora: vai na janela da frente do "Sistema"
  readonly systemTheme = inject(ThemeService).systemTheme;

  readonly themes = THEMES;
  readonly accents = ACCENTS;
  readonly palettes = PALETTES;
  readonly sampleColors = SAMPLE_COLORS;

  setTheme(theme: ThemePreference) {
    this.draft.appearance.update((a) => ({ ...a, theme }));
  }

  setAccent(accent: AccentColor) {
    this.draft.appearance.update((a) => ({ ...a, accent }));
  }

  setColumnColor(columnColor: boolean) {
    this.draft.appearance.update((a) => ({ ...a, columnColor }));
  }

  setColumnPalette(columnPalette: ColumnPalette) {
    this.draft.appearance.update((a) => ({ ...a, columnPalette }));
  }

  setReducedMotion(reducedMotion: boolean) {
    this.draft.appearance.update((a) => ({ ...a, reducedMotion }));
  }
}
