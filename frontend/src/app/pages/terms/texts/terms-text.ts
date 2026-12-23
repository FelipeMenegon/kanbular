import { LEGAL } from '../../../shared/config/legal.config';

// o que o texto dos Termos usa, qualquer que seja o idioma
export class TermsText {
  protected readonly legal = LEGAL;

  // clicar de novo no mesmo link não muda o endereço: rola aqui também
  protected scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
