import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

// Guards são "porteiros" das rotas: o Angular roda antes de abrir a página.
// Devolver true deixa entrar; devolver uma UrlTree manda pra outro endereço.

// páginas do app: só com sessão. Sem sessão, vai pro login.
export const authGuard: CanActivateFn = async () => {
  // inject() antes do await: depois dele o Angular já não sabe de onde injetar
  const auth = inject(AuthService);
  const router = inject(Router);

  return (await auth.checkSession()) || router.parseUrl('/login');
};

// tela de login: quem já está logado não precisa dela e vai direto pros quadros
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return (await auth.checkSession()) ? router.parseUrl('/my-projects') : true;
};
