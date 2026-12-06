import { Routes } from '@angular/router';
import { Kanban } from './pages/home/components/kanban/kanban';

export const routes: Routes = [
  { path: '', component: Kanban, title: 'Kanbular' },
  {
    path: 'my-projects',
    loadComponent: () => import('./pages/my-projects/my-projects').then((m) => m.MyProjects),
    title: 'Meus Projetos · Kanbular',
  },
  { path: '**', redirectTo: '' },
];
