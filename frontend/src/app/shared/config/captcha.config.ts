import { InjectionToken } from '@angular/core';

// Chave do site do captcha (Cloudflare Turnstile).
//
// A chave do SITE é pública de propósito (ela aparece no HTML da página), então
// pode ficar no repositório. A chave SECRETA fica só na API (user-secrets).
//
// Esta é a chave de TESTE da Cloudflare: o widget sempre aprova. Pra valer de
// verdade, crie um site no painel da Cloudflare (Turnstile) e troque aqui.
export const TURNSTILE_SITE_KEY = '1x00000000000000000000AA';

// InjectionToken: deixa os testes trocarem a chave ('' = captcha desligado)
export const CAPTCHA_SITE_KEY = new InjectionToken<string>('CAPTCHA_SITE_KEY', {
  factory: () => TURNSTILE_SITE_KEY,
});
