import { CanDeactivateFn, Routes } from '@angular/router';
import { panelGuard } from './pages/panel/panel.guard';
import { termsText } from './pages/terms/terms-text.resolver';
import { authGuard, confirmEmailGuard, guestGuard, inviteGuard } from './shared/guards/auth.guard';
import { t } from './shared/i18n/translate';

// Configurações guarda as alterações como rascunho até salvar. Trocar de aba
// lá dentro não perde nada; sair da página com algo pendente é bloqueado e a
// barra de salvar chacoalha (Settings.canLeave).
const leaveSettings: CanDeactivateFn<{ canLeave(): boolean }> = (page, _route, _state, next) =>
  next.url.startsWith('/settings') || page.canLeave();

// editor de template: sair sem publicar pergunta antes (TemplateEditor.canLeave)
const leaveEditor: CanDeactivateFn<{ canLeave(): boolean | Promise<boolean> }> = (page) =>
  page.canLeave();

// as páginas do menu são baixadas por trás (ver preload-pages.ts): o clique abre na hora
const PRELOAD = { preload: true };

// canActivate: [authGuard] = só abre com login (ver shared/guards/auth.guard.ts)
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/home/components/kanban/kanban').then((m) => m.Kanban),
    canActivate: [authGuard],
    data: PRELOAD,
    title: 'Kanbular',
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/auth/auth').then((m) => m.Auth),
    canActivate: [guestGuard],
    title: t('Entrar | Kanbular'),
  },
  {
    path: 'my-projects',
    loadComponent: () => import('./pages/my-projects/my-projects').then((m) => m.MyProjects),
    canActivate: [authGuard],
    data: PRELOAD,
    title: t('Meus Projetos | Kanbular'),
  },
  {
    path: 'marketplace',
    loadComponent: () => import('./pages/marketplace/marketplace').then((m) => m.Marketplace),
    canActivate: [authGuard],
    data: PRELOAD,
    title: t('Marketplace | Kanbular'),
  },
  {
    path: 'marketplace/new',
    loadComponent: () =>
      import('./pages/marketplace/template-editor/template-editor').then((m) => m.TemplateEditor),
    canActivate: [authGuard],
    canDeactivate: [leaveEditor],
    title: t('Novo template | Kanbular'),
  },
  {
    path: 'marketplace/:id',
    loadComponent: () =>
      import('./pages/marketplace/template-detail/template-detail').then((m) => m.TemplateDetail),
    canActivate: [authGuard],
    data: PRELOAD,
    title: t('Template | Kanbular'),
  },
  {
    path: 'marketplace/:id/edit',
    loadComponent: () =>
      import('./pages/marketplace/template-editor/template-editor').then((m) => m.TemplateEditor),
    canActivate: [authGuard],
    canDeactivate: [leaveEditor],
    title: t('Editar template | Kanbular'),
  },
  {
    path: 'statistics',
    loadComponent: () => import('./pages/statistics/statistics').then((m) => m.Statistics),
    canActivate: [authGuard],
    data: PRELOAD,
    title: t('Estatísticas | Kanbular'),
  },
  { path: 'settings', redirectTo: 'settings/account', pathMatch: 'full' },
  {
    path: 'settings/:section',
    loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings),
    canActivate: [authGuard],
    canDeactivate: [leaveSettings],
    data: PRELOAD,
    title: t('Configurações | Kanbular'),
  },
  // o QR code do "Gere um código" abre aqui (ver pages/invite)
  {
    path: 'invite/:code',
    loadComponent: () => import('./pages/invite/invite').then((m) => m.Invite),
    canActivate: [inviteGuard],
    title: t('Convite | Kanbular'),
  },
  // o código de 6 números que chega por e-mail
  {
    path: 'confirm-email',
    loadComponent: () => import('./pages/confirm-email/confirm-email').then((m) => m.ConfirmEmail),
    canActivate: [confirmEmailGuard],
    title: t('Confirmar e-mail | Kanbular'),
  },
  // termos de uso e privacidade: abre com ou sem login (o cadastro linka pra cá)
  {
    path: 'terms',
    loadComponent: () => import('./pages/terms/terms').then((m) => m.Terms),
    resolve: { text: termsText },
    title: t('Termos de Uso e Privacidade | Kanbular'),
  },
  // painel de administração: o endereço é secreto, quem reconhece é a API
  {
    path: ':panel',
    loadComponent: () => import('./pages/panel/panel').then((m) => m.Panel),
    canMatch: [panelGuard],
    title: 'Kanbular',
  },
  { path: '**', redirectTo: '' },
];
