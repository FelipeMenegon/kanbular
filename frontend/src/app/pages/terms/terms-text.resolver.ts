import { Type } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { language } from '../../shared/i18n/translate';

// O texto dos Termos no idioma da página: só ele é baixado. Vem pela rota pra já estar
// pronto quando a página aparece (o "#privacidade" do endereço rola até a seção na hora).
export const termsText: ResolveFn<Type<unknown>> = () => {
  if (language === 'en') return import('./texts/terms-en').then((m) => m.TermsEn);
  if (language === 'es') return import('./texts/terms-es').then((m) => m.TermsEs);
  return import('./texts/terms-pt').then((m) => m.TermsPt);
};
