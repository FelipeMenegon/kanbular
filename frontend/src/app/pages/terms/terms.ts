import { NgComponentOutlet } from '@angular/common';
import { Component, Type, afterRenderEffect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ThemeIcon } from '../../shared/components/theme-icon/theme-icon';
import { LEGAL } from '../../shared/config/legal.config';
import { t } from '../../shared/i18n/translate';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';
import { ThemeService } from '../../shared/services/theme.service';

// índice da lateral: cada id é o de um <section> de texts/terms-*.html
const SECTIONS = [
  { id: 'aceitacao', title: t('Aceitação dos termos') },
  { id: 'definicoes', title: t('Definições') },
  { id: 'cadastro', title: t('Cadastro e elegibilidade') },
  { id: 'conta', title: t('Segurança da conta') },
  { id: 'uso', title: t('Uso permitido') },
  { id: 'conteudo', title: t('Seu conteúdo') },
  { id: 'colaboracao', title: t('Colaboração') },
  { id: 'propriedade', title: t('Propriedade intelectual') },
  { id: 'terceiros', title: t('Serviços de terceiros') },
  { id: 'disponibilidade', title: t('Disponibilidade e mudanças') },
  { id: 'garantias', title: t('Isenção de garantias') },
  { id: 'responsabilidade', title: t('Limitação de responsabilidade') },
  { id: 'indenizacao', title: t('Indenização') },
  { id: 'encerramento', title: t('Suspensão e encerramento') },
  { id: 'privacidade', title: t('Política de Privacidade') },
  { id: 'cookies', title: t('Cookies e armazenamento') },
  { id: 'alteracoes', title: t('Alterações destes termos') },
  { id: 'gerais', title: t('Disposições gerais') },
  { id: 'foro', title: t('Lei aplicável e foro') },
  { id: 'contato', title: t('Contato') },
];

// Termos de Uso e Política de Privacidade. Abre sem login e fora do layout do
// app (ver BARE_PAGES no app.ts), igual à tela de entrar.
@Component({
  selector: 'app-terms',
  imports: [NgComponentOutlet, RouterLink, ThemeIcon, TranslatePipe],
  templateUrl: './terms.html',
  styleUrl: './terms.scss',
})
export class Terms {
  protected theme = inject(ThemeService);

  protected readonly legal = LEGAL;
  protected readonly sections = SECTIONS;

  private readonly route = inject(ActivatedRoute);

  // o texto no idioma da página (ver terms-text.resolver.ts)
  protected readonly text: Type<unknown> = this.route.snapshot.data['text'];

  // a página rola dentro do próprio componente (não da janela), então o
  // "#privacidade" do endereço é levado até a seção aqui
  private readonly fragment = toSignal(this.route.fragment);

  constructor() {
    afterRenderEffect(() => {
      const id = this.fragment();
      if (id) this.scrollTo(id);
    });
  }

  // clicar de novo no mesmo item do índice não muda o endereço: rola aqui também
  protected scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
