// Em que idioma o site aparece. Fica guardado neste navegador, como o tema: quem
// não escolheu nada vê o idioma do sistema (o que o navegador informa).

export const LANGUAGES = ['pt-BR', 'en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];

// "system" segue o idioma do sistema
export type LanguagePreference = Language | 'system';

// a mesma chave é lida pelo script do index.html, que acerta o <html lang>
const STORAGE_KEY = 'kanbular-language';

// quem usa um idioma que o site não tem vê o inglês
const FALLBACK: Language = 'en';

// "es-MX" e "es" são espanhol; "pt-PT" também abre em português
export function matchLanguage(tag: string): Language | null {
  const base = tag.toLowerCase().split('-')[0];
  return LANGUAGES.find((language) => language.split('-')[0].toLowerCase() === base) ?? null;
}

// o primeiro da lista da pessoa que o site tem
export function detectLanguage(tags: readonly string[]): Language {
  for (const tag of tags) {
    const language = matchLanguage(tag);
    if (language) return language;
  }
  return FALLBACK;
}

// O país da pessoa muda o formato das datas e dos números (o inglês do Reino Unido
// escreve 23/12; o dos Estados Unidos, 12/23)
export function localeOf(language: Language, tags: readonly string[]): string {
  if (language === 'pt-BR') return language;
  return (
    tags.find((tag) => matchLanguage(tag) === language) ?? (language === 'en' ? 'en-US' : language)
  );
}

export function systemTags(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length ? navigator.languages : [navigator.language ?? ''];
}

export function savedPreference(): LanguagePreference {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.find((language) => language === saved) ?? 'system';
  } catch {
    return 'system';
  }
}

export function savePreference(preference: LanguagePreference) {
  try {
    if (preference === 'system') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // storage bloqueado (aba anônima, etc.): só não fica salvo
  }
}

export function resolveLanguage(preference: LanguagePreference): Language {
  return preference === 'system' ? detectLanguage(systemTags()) : preference;
}
