import { t } from '../i18n/translate';

// Transforma o User-Agent (o texto que o navegador manda em toda requisição)
// em algo legível pra lista de sessões conectadas: "Chrome no Windows".
// Não precisa ser perfeito: é só pra pessoa reconhecer onde está logada.

export interface Device {
  label: string; // "Chrome no Windows"
  mobile: boolean; // muda o ícone: celular ou computador
}

// a ordem importa: o Edge e o Opera também dizem "Chrome", e o Chrome também diz "Safari"
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

// o Android também diz "Linux", e o iPhone também diz "Mac OS X"
const SYSTEMS: [RegExp, string][] = [
  [/Windows/, 'Windows'],
  [/Android/, 'Android'],
  [/iPhone|iPad|iPod/, 'iOS'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
];

export function describeDevice(userAgent: string): Device {
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const mobile = /Mobi|Android|iPhone|iPod/.test(userAgent);

  const label =
    browser && system
      ? t('{browser} no {system}', { browser, system })
      : (browser ?? system ?? t('Navegador desconhecido'));

  return { label, mobile };
}
