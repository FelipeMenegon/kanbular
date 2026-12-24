import { CONTACT_EMAIL } from './contact.config';
import { locale, t } from '../i18n/translate';

// Os Termos de Uso em vigor. Mudou o texto (pages/terms/texts)? Troque a
// versão aqui e no backend (LegalRules.TermsVersion; um teste de lá confere se são
// iguais) e refaça a lista do que mudou: ela aparece na aba Sistema do sino pra
// quem aceitou uma versão anterior.
const VERSION = '2026-12-25';

// O controller é quem responde pelos dados (LGPD, art. 9º, III). Pessoa física:
// nome completo. Empresa: razão social e CNPJ.
export const LEGAL = {
  updatedAt: new Date(`${VERSION}T12:00`).toLocaleDateString(locale, { dateStyle: 'long' }),
  controller: 'Felipe Menegon Sanches',
  contactEmail: CONTACT_EMAIL,
  changes: [
    t('Para confirmar o seu e-mail, enviamos um código pelo Resend, que recebe o seu endereço.'),
    t('Um filtro automático confere o que você publica no Marketplace, seu nome, suas fotos e os palavrões nos projetos.'),
    t('Esse filtro usa a OpenAI, que recebe também as imagens anexadas nas tarefas. Os textos dos projetos não são enviados.'),
    t('Quem responde pelos seus dados agora está identificado nos Termos.'),
    t('Você pode baixar uma cópia dos seus dados em Configurações › Gerenciar conta.'),
    t('Dá para denunciar templates e comentários do Marketplace.'),
    t('O que você coloca no projeto de outra pessoa continua lá se você sair.'),
    t('As cópias de segurança são descartadas em até 30 dias.'),
    t('Um cookie novo reconhece este navegador e protege o seu login.'),
  ],
};
