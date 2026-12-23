import { DOCUMENT, Service, inject, signal } from '@angular/core';
import {
  LanguagePreference,
  resolveLanguage,
  savePreference,
  savedPreference,
} from '../i18n/language';
import { language } from '../i18n/translate';

// A escolha de idioma de Configurações > Aparência. O dicionário entra quando a página
// abre (ver translate.ts), então trocar recarrega a página já no idioma novo.
@Service()
export class LanguageService {
  private document = inject(DOCUMENT);

  readonly preference = signal<LanguagePreference>(savedPreference());

  // devolve se a página vai recarregar: "Sistema" e o idioma dele mostram a mesma coisa
  setPreference(preference: LanguagePreference): boolean {
    savePreference(preference);
    this.preference.set(preference);
    if (resolveLanguage(preference) === language) return false;
    this.document.location.reload();
    return true;
  }
}
