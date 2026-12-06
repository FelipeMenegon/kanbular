import { Routes } from '@angular/router';
import { Kanban } from './pages/home/components/kanban/kanban';

export const routes: Routes = [
  { path: '', component: Kanban, title: 'Kanbular' },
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
  { path: '**', redirectTo: '' },
];
