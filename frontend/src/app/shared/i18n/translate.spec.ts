import { EN } from './en';
import { ES } from './es';
import { Dictionary, fill, language, lookup, t, translateMessage } from './translate';

const dictionary: Dictionary = {
  Salvar: 'Save',
  'editor|Sair': 'Leave',
  Sair: 'Sign out',
  '{$INTERPOLATION} de {$INTERPOLATION_1}': '{$INTERPOLATION_1} has {$INTERPOLATION}',
  novas: 'new',
};

// o que o compilador do Angular gera pra um i18n
function message(parts: string[], values: unknown[] = []) {
  const template = Object.assign([...parts], { raw: parts }) as unknown as TemplateStringsArray;
  const [strings, substitutions] = translateMessage(template, values, dictionary);
  return strings.reduce((text, part, i) => text + String(substitutions[i - 1]) + part);
}

describe('t', () => {
  it('shows the text in the code in Portuguese', () => {
    expect(language).toBe('pt-BR');
    expect(t('Salvar')).toBe('Salvar');
    expect(t('Olá, {name}!', { name: 'Ana' })).toBe('Olá, Ana!');
  });

  it('does not show the meaning, but keeps a bar that is part of the text', () => {
    expect(lookup('editor|Sair', {})).toBe('Sair');
    expect(lookup('Entrar | Kanbular', {})).toBe('Entrar | Kanbular');
  });

  it('separates texts that are the same in Portuguese by meaning', () => {
    expect(lookup('editor|Sair', dictionary)).toBe('Leave');
    expect(lookup('Sair', dictionary)).toBe('Sign out');
  });

  it('fills what changes without touching what was typed', () => {
    expect(fill('{name} moveu {task}', { name: '{task}', task: 'X' })).toBe('{task} moveu X');
    expect(fill('{count} dias', { count: 0 })).toBe('0 dias');
  });
});

describe('translateMessage', () => {
  it('translates and can change the order of the values', () => {
    expect(message(['', ':INTERPOLATION: de ', ':INTERPOLATION_1:'], ['3', '10'])).toBe('10 has 3');
  });

  it('keeps the space around the text', () => {
    expect(message([' novas'])).toBe(' new');
  });

  it('shows Portuguese when there is no translation', () => {
    expect(message(['Sem tradução'])).toBe('Sem tradução');
  });
});

// "npm run i18n" confere se os dicionários estão completos; aqui, os erros de digitação
describe.each([
  ['English', EN],
  ['Spanish', ES],
])('%s dictionary', (name, texts) => {
  const entries = Object.entries(texts);

  it('ends each text with the same punctuation', () => {
    const end = (text: string) => /[.…:?!]$/.exec(text)?.[0] ?? '';
    const sentences = entries.filter(([key]) => !key.endsWith(' sem.')); // "1–2 sem."
    expect(sentences.filter(([key, text]) => end(key) !== end(text)).map(([key]) => key)).toEqual(
      [],
    );
  });

  it('starts with a capital letter only where Portuguese does', () => {
    const lower = (text: string) => /^\p{Ll}/u.test(text);
    expect(
      entries
        .filter(([key, text]) => lower(key.replace(/^editor\|/, '')) !== lower(text))
        .map(([key]) => key),
    ).toEqual([]);
  });

  it('has no Portuguese letters left', () => {
    expect(entries.filter(([, text]) => /[ãõçàâêô]/i.test(text)).map(([key]) => key)).toEqual([]);
  });

  it('opens the Spanish questions and exclamations', () => {
    if (name !== 'Spanish') return;
    const wrong = entries.filter(
      ([, text]) =>
        (/\?$/.test(text) && !text.includes('¿')) || (/!$/.test(text) && !text.includes('¡')),
    );
    expect(wrong).toEqual([]);
  });
});
