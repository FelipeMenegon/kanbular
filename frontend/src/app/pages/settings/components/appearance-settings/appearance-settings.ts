import { Component, inject } from '@angular/core';
import {
  AccentColor,
  ThemePreference,
  ThemeService,
} from '../../../../shared/services/theme.service';
import { SettingsDraft } from '../../settings-draft';
import { AppPreview } from '../app-preview/app-preview';
import { ThemeIcon } from '../../../../shared/components/theme-icon/theme-icon';
import { TranslatePipe } from '../../../../shared/i18n/translate.pipe';
import { LANGUAGES, Language, LanguagePreference, resolveLanguage } from '../../../../shared/i18n/language';
import { t } from '../../../../shared/i18n/translate';

const THEMES: { value: ThemePreference; label: string; hint: string }[] = [
  { value: 'light', label: t('Claro'), hint: t('Fundo branco') },
  { value: 'dark', label: t('Escuro'), hint: t('Fundo preto, cansa menos à noite') },
  { value: 'system', label: t('Sistema'), hint: t('Segue o seu computador') },
];

const ACCENTS: { value: AccentColor; label: string }[] = [
  { value: 'purple', label: t('Roxo') },
  { value: 'blue', label: t('Azul') },
  { value: 'teal', label: t('Turquesa') },
  { value: 'green', label: t('Verde') },
  { value: 'orange', label: t('Laranja') },
  { value: 'pink', label: t('Rosa') },
  { value: 'red', label: t('Vermelho') },
];

// cada idioma com o próprio nome: quem caiu no idioma errado reconhece o seu
const LANGUAGE_NAMES: Record<Language, string> = {
  'pt-BR': 'Português',
  en: 'English',
  es: 'Español',
};

const LANGUAGE_OPTIONS: { value: LanguagePreference; label: string; hint?: string }[] = [
  { value: 'system', label: t('Automático'), hint: LANGUAGE_NAMES[resolveLanguage('system')] },
  ...LANGUAGES.map((value) => ({ value, label: LANGUAGE_NAMES[value] })),
];

@Component({
  selector: 'app-appearance-settings',
  imports: [AppPreview, ThemeIcon, TranslatePipe],
  templateUrl: './appearance-settings.html',
  styleUrl: './appearance-settings.scss',
})
export class AppearanceSettings {
  readonly draft = inject(SettingsDraft);

  // tema que o computador usa agora: vai na janela da frente do "Sistema"
  readonly systemTheme = inject(ThemeService).systemTheme;

  readonly themes = THEMES;
  readonly accents = ACCENTS;
  readonly languages = LANGUAGE_OPTIONS;

  setTheme(theme: ThemePreference) {
    this.draft.appearance.update((a) => ({ ...a, theme }));
  }

  setAccent(accent: AccentColor) {
    this.draft.appearance.update((a) => ({ ...a, accent }));
  }

  setLanguage(language: LanguagePreference) {
    this.draft.appearance.update((a) => ({ ...a, language }));
  }

  setReducedMotion(reducedMotion: boolean) {
    this.draft.appearance.update((a) => ({ ...a, reducedMotion }));
  }
}
