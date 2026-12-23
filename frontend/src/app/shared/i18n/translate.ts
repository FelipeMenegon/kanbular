import { ɵparseMessage, ɵparseTranslation } from '@angular/localize';
import { Language, localeOf, resolveLanguage, savedPreference, systemTags } from './language';

// As traduções do site. O português fica escrito no próprio código, e cada
// dicionário (en.ts, es.ts) vai do texto em português pra tradução dele:
//
//   'Salvar': 'Save'
//
// Três jeitos de marcar um texto:
// - no HTML, texto fixo: <button i18n>Salvar</button>, <input i18n-placeholder ...>
// - no HTML, dentro de uma expressão: {{ (saving() ? 'Salvando…' : 'Salvar') | t }}
// - no TypeScript: t('Olá, {name}!', { name })
//
// Texto que muda de sentido conforme o lugar leva um prefixo: t('convite|Entrar')
// e i18n="convite|". Em português só aparece o que vem depois da barra.
//
// "npm run i18n" confere se não falta nem sobra nada nos dicionários.
export type Dictionary = Readonly<Record<string, string>>;
type Params = Readonly<Record<string, string | number>>;

const DICTIONARIES: Partial<Record<Language, () => Promise<Dictionary>>> = {
  en: () => import('./en').then((m) => m.EN),
  es: () => import('./es').then((m) => m.ES),
};

// O idioma desta página. Não muda com ela aberta: trocar nas Configurações recarrega.
let current = resolveLanguage(savedPreference());

// O "await" segura os arquivos que importam este: quando uma lista de textos
// (fora de classe ou função) é montada, o dicionário já chegou.
const dictionary: Dictionary = await loadDictionary();

export const language: Language = current;

// pra Intl: datas, números e ordem alfabética
export const locale = localeOf(language, systemTags());

async function loadDictionary(): Promise<Dictionary> {
  try {
    return (await DICTIONARIES[current]?.()) ?? {};
  } catch {
    // sem internet ou versão velha da página: melhor em português do que em branco
    current = 'pt-BR';
    return {};
  }
}

// só dá um sentido quando não tem espaço antes da barra
const MEANING = /^[\p{L}\d-]+\|/u;

export function lookup(key: string, from: Dictionary = dictionary): string {
  return from[key] ?? key.replace(MEANING, '');
}

export function fill(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match));
}

export function t(text: string, params?: Params): string {
  return fill(lookup(text), params);
}

// ---------- o i18n do HTML ----------

// O Angular quebra o texto nas partes que mudam e entrega aqui: "Olá, {$INTERPOLATION}!".
// No dicionário o espaço em volta e as quebras de linha do HTML não contam.
export function translateMessage(
  parts: TemplateStringsArray,
  values: readonly unknown[],
  from: Dictionary = dictionary,
): [TemplateStringsArray, readonly unknown[]] {
  const message = ɵparseMessage(parts, values);
  const source = message.text.replace(/\s+/g, ' ');
  const key = source.trim();
  const text = from[message.meaning ? `${message.meaning}|${key}` : key] ?? key;

  const before = source.startsWith(' ') ? ' ' : '';
  const after = source.length > 1 && source.endsWith(' ') ? ' ' : '';
  const translation = ɵparseTranslation(before + text + after);
  return [
    translation.messageParts,
    translation.placeholderNames.map((name) => message.substitutions[name]),
  ];
}

$localize.translate = (parts, values) => translateMessage(parts, values);

if (typeof document !== 'undefined') document.documentElement.lang = language;
