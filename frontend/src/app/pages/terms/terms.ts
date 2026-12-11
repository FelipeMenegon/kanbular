import { Component, afterRenderEffect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ThemeIcon } from '../../shared/components/theme-icon/theme-icon';
import { ThemeService } from '../../shared/services/theme.service';

// Dados que aparecem no texto. Antes de publicar o site, troque:
// - controller: quem responde pelos dados (LGPD, art. 9º, III). Pessoa física:
//   nome completo. Empresa: razão social e CNPJ.
// - contactEmail: o e-mail real que vai receber pedidos de privacidade.
// Mudou o texto dos termos? Atualize updatedAt e, no backend,
// LegalRules.TermsVersion (a versão que cada conta guarda ao aceitar).
const LEGAL = {
  updatedAt: '11 de dezembro de 2026',
  controller: 'Kanbular',
  contactEmail: 'contato@exemplo.com',
};

// índice da lateral: cada id é o de um <section> do terms.html
const SECTIONS = [
  { id: 'aceitacao', title: 'Aceitação dos termos' },
  { id: 'definicoes', title: 'Definições' },
  { id: 'cadastro', title: 'Cadastro e elegibilidade' },
  { id: 'conta', title: 'Segurança da conta' },
  { id: 'uso', title: 'Uso permitido' },
  { id: 'conteudo', title: 'Seu conteúdo' },
  { id: 'colaboracao', title: 'Colaboração' },
  { id: 'propriedade', title: 'Propriedade intelectual' },
  { id: 'terceiros', title: 'Serviços de terceiros' },
  { id: 'disponibilidade', title: 'Disponibilidade e mudanças' },
  { id: 'garantias', title: 'Isenção de garantias' },
  { id: 'responsabilidade', title: 'Limitação de responsabilidade' },
  { id: 'indenizacao', title: 'Indenização' },
  { id: 'encerramento', title: 'Suspensão e encerramento' },
  { id: 'privacidade', title: 'Política de Privacidade' },
  { id: 'cookies', title: 'Cookies e armazenamento' },
  { id: 'alteracoes', title: 'Alterações destes termos' },
  { id: 'gerais', title: 'Disposições gerais' },
  { id: 'foro', title: 'Lei aplicável e foro' },
  { id: 'contato', title: 'Contato' },
];

// Termos de Uso e Política de Privacidade. Abre sem login e fora do layout do
// app (ver BARE_PAGES no app.ts), igual à tela de entrar.
@Component({
  selector: 'app-terms',
  imports: [RouterLink, ThemeIcon],
  templateUrl: './terms.html',
  styleUrl: './terms.scss',
})
export class Terms {
  protected theme = inject(ThemeService);

  protected readonly legal = LEGAL;
  protected readonly sections = SECTIONS;

  // a página rola dentro do próprio componente (não da janela), então o
  // "#privacidade" do endereço é levado até a seção aqui
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);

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
