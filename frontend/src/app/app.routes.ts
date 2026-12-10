import { CanDeactivateFn, Routes } from '@angular/router';
import { Kanban } from './pages/home/components/kanban/kanban';

// Configurações guarda as alterações como rascunho até salvar. Trocar de aba
// lá dentro não perde nada; sair da página com algo pendente é bloqueado e a
// barra de salvar chacoalha (Settings.canLeave).
const leaveSettings: CanDeactivateFn<{ canLeave(): boolean }> = (page, _route, _state, next) =>
  next.url.startsWith('/settings') || page.canLeave();

export const routes: Routes = [
  { path: '', component: Kanban, title: 'Kanbular' },
  {
    path: 'login',
    loadComponent: () => import('./pages/auth/auth').then((m) => m.Auth),
    title: 'Entrar | Kanbular',
  },
  {
    path: 'my-projects',
    loadComponent: () => import('./pages/my-projects/my-projects').then((m) => m.MyProjects),
    title: 'Meus Projetos | Kanbular',
  },
  {
    path: 'statistics',
    loadComponent: () => import('./pages/statistics/statistics').then((m) => m.Statistics),
    title: 'Estatísticas | Kanbular',
  },
  { path: 'settings', redirectTo: 'settings/account', pathMatch: 'full' },
  {
    path: 'settings/:section',
    loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings),
    canDeactivate: [leaveSettings],
    title: 'Configurações | Kanbular',
  },
  { path: '**', redirectTo: '' },
];
