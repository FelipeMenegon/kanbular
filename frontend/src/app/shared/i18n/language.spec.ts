import {
  detectLanguage,
  localeOf,
  resolveLanguage,
  savePreference,
  savedPreference,
} from './language';

describe('detectLanguage', () => {
  it('uses the first system language the site has', () => {
    expect(detectLanguage(['pt-BR', 'en-US'])).toBe('pt-BR');
    expect(detectLanguage(['es-MX', 'es', 'en'])).toBe('es');
    expect(detectLanguage(['en-GB'])).toBe('en');
    expect(detectLanguage(['fr-FR', 'es-ES', 'en'])).toBe('es');
  });

  it('opens in Portuguese for Portugal too', () => {
    expect(detectLanguage(['pt-PT'])).toBe('pt-BR');
    expect(detectLanguage(['pt'])).toBe('pt-BR');
  });

  it('falls back to English when the site does not have the language', () => {
    expect(detectLanguage(['ja-JP', 'fr'])).toBe('en');
    expect(detectLanguage([''])).toBe('en');
    expect(detectLanguage([])).toBe('en');
  });
});

describe('localeOf', () => {
  it('keeps the country of the person, for dates and numbers', () => {
    expect(localeOf('en', ['pt-BR', 'en-GB'])).toBe('en-GB');
    expect(localeOf('es', ['es-MX'])).toBe('es-MX');
  });

  it('has a default when the language was chosen in Settings', () => {
    expect(localeOf('en', ['pt-BR'])).toBe('en-US');
    expect(localeOf('es', ['pt-BR'])).toBe('es');
    expect(localeOf('pt-BR', ['pt-PT'])).toBe('pt-BR');
  });
});

describe('saved preference', () => {
  afterEach(() => savePreference('pt-BR'));

  it('follows the system until a language is chosen', () => {
    savePreference('system');
    expect(savedPreference()).toBe('system');

    savePreference('es');
    expect(savedPreference()).toBe('es');
    expect(resolveLanguage('es')).toBe('es');
  });

  it('ignores a value it does not know', () => {
    localStorage.setItem('kanbular-language', 'xx');
    expect(savedPreference()).toBe('system');
  });
});
