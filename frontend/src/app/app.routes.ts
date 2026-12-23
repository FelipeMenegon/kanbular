import { CanDeactivateFn, Routes } from '@angular/router';
import { Kanban } from './pages/home/components/kanban/kanban';
import { panelGuard } from './pages/panel/panel.guard';
import { authGuard, guestGuard, inviteGuard } from './shared/guards/auth.guard';

// Configurações guarda as alterações como rascunho até salvar. Trocar de aba
// lá dentro não perde nada; sair da página com algo pendente é bloqueado e a
// barra de salvar chacoalha (Settings.canLeave).
const leaveSettings: CanDeactivateFn<{ canLeave(): boolean }> = (page, _route, _state, next) =>
  next.url.startsWith('/settings') || page.canLeave();

// editor de template: sair sem publicar pergunta antes (TemplateEditor.canLeave)
const leaveEditor: CanDeactivateFn<{ canLeave(): boolean | Promise<boolean> }> = (page) =>
  page.canLeave();

// canActivate: [authGuard] = só abre com login (ver shared/guards/auth.guard.ts)
export const routes: Routes = [
  { path: '', component: Kanban, canActivate: [authGuard], title: 'Kanbular' },
  {
    path: 'login',
    loadComponent: () => import('./pages/auth/auth').then((m) => m.Auth),
    canActivate: [guestGuard],
    title: 'Entrar | Kanbular',
  },
  {
    path: 'my-projects',
    loadComponent: () => import('./pages/my-projects/my-projects').then((m) => m.MyProjects),
    canActivate: [authGuard],
    title: 'Meus Projetos | Kanbular',
  },
  {
    path: 'marketplace',
    loadComponent: () => import('./pages/marketplace/marketplace').then((m) => m.Marketplace),
    canActivate: [authGuard],
    title: 'Marketplace | Kanbular',
  },
  {
    path: 'marketplace/new',
    loadComponent: () =>
      import('./pages/marketplace/template-editor/template-editor').then((m) => m.TemplateEditor),
    canActivate: [authGuard],
    canDeactivate: [leaveEditor],
    title: 'Novo template | Kanbular',
  },
  {
    path: 'marketplace/:id',
    loadComponent: () =>
      import('./pages/marketplace/template-detail/template-detail').then((m) => m.TemplateDetail),
    canActivate: [authGuard],
    title: 'Template | Kanbular',
  },
  {
    path: 'marketplace/:id/edit',
    loadComponent: () =>
      import('./pages/marketplace/template-editor/template-editor').then((m) => m.TemplateEditor),
    canActivate: [authGuard],
    canDeactivate: [leaveEditor],
    title: 'Editar template | Kanbular',
  },
  {
    path: 'statistics',
    loadComponent: () => import('./pages/statistics/statistics').then((m) => m.Statistics),
    canActivate: [authGuard],
    title: 'Estatísticas | Kanbular',
  },
  { path: 'settings', redirectTo: 'settings/account', pathMatch: 'full' },
  {
    path: 'settings/:section',
    loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings),
    canActivate: [authGuard],
    canDeactivate: [leaveSettings],
    title: 'Configurações | Kanbular',
  },
  // o QR code do "Gere um código" abre aqui (ver pages/invite)
  {
    path: 'invite/:code',
    loadComponent: () => import('./pages/invite/invite').then((m) => m.Invite),
    canActivate: [inviteGuard],
    title: 'Convite | Kanbular',
  },
  // termos de uso e privacidade: abre com ou sem login (o cadastro linka pra cá)
  {
    path: 'terms',
    loadComponent: () => import('./pages/terms/terms').then((m) => m.Terms),
    title: 'Termos de Uso e Privacidade | Kanbular',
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
