import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { CollaborationService } from '../services/collaboration.service';

// Guards são "porteiros" das rotas: o Angular roda antes de abrir a página.
// Devolver true deixa entrar; devolver uma UrlTree manda pra outro endereço.

// páginas do app: só com sessão. Sem sessão, vai pro login.
// Acabou de entrar com um convite (QR) guardado? Volta pra ele primeiro.
// Vale pro login com senha e pro do Google, que voltam pra /my-projects.
export const authGuard: CanActivateFn = async (route) => {
  // inject() antes do await: depois dele o Angular já não sabe de onde injetar
  const auth = inject(AuthService);
  const router = inject(Router);
  const collab = inject(CollaborationService);

  // O Angular só baixaria o código da página depois da resposta. Pedindo já, os
  // dois vêm juntos (o navegador não baixa duas vezes). Se falhar, quem avisa é o
  // próprio Angular, quando pedir de novo.
  if (!auth.user()) Promise.resolve(route.routeConfig?.loadComponent?.()).catch(() => {});

  if (!(await auth.checkSession())) return router.parseUrl('/login');

  const invite = collab.takePendingInvite();
  return invite ? router.parseUrl(`/invite/${invite}`) : true;
};

// convite do QR code: sem sessão, guarda o código e vai pro login; o
// authGuard traz a pessoa de volta pra cá quando o login terminar
export const inviteGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const collab = inject(CollaborationService);

  if (await auth.checkSession()) return true;

  collab.savePendingInvite(route.paramMap.get('code') ?? '');
  return router.parseUrl('/login');
};

// confirmar o e-mail: só pra quem ainda não confirmou. Não usa o authGuard porque ele
// gastaria aqui o convite guardado; ele espera a pessoa chegar em /my-projects
export const confirmEmailGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!(await auth.checkSession())) return router.parseUrl('/login');
  return auth.user()?.confirmEmail ? true : router.parseUrl('/my-projects');
};

// tela de login: quem já está logado não precisa dela e vai direto pros quadros
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return (await auth.checkSession()) ? router.parseUrl('/my-projects') : true;
};
