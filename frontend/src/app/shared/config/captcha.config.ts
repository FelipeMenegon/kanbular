import { InjectionToken } from '@angular/core';

// Chave do site do captcha (Cloudflare Turnstile).
//
// A chave do SITE é pública de propósito (ela aparece no HTML da página), então
// pode ficar no repositório. A chave SECRETA fica só na API (user-secrets).
//
// Sem nada configurado vale a chave de TESTE da Cloudflare: o widget sempre
// aprova. A de verdade entra na hora do build, sem mexer aqui (ver README):
//   ng build --define KANBULAR_CAPTCHA_SITE_KEY="'0x4AAA...'"
declare const KANBULAR_CAPTCHA_SITE_KEY: string;

const TEST_SITE_KEY = '1x00000000000000000000AA';

export const TURNSTILE_SITE_KEY =
  typeof KANBULAR_CAPTCHA_SITE_KEY === 'undefined' ? TEST_SITE_KEY : KANBULAR_CAPTCHA_SITE_KEY;

// InjectionToken: deixa os testes trocarem a chave ('' = captcha desligado)
export const CAPTCHA_SITE_KEY = new InjectionToken<string>('CAPTCHA_SITE_KEY', {
  factory: () => TURNSTILE_SITE_KEY,
});
