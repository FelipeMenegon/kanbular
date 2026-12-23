import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AUTH_API, PANEL_API } from '../config/api.config';
import { AuthService } from '../services/auth.service';

// rotas onde o 401 é esperado e quem chamou já trata: senha errada no login,
// /me sem sessão (o guard decide pra onde ir) e o próprio logout
const EXPECTED_401 = new Set([
  `${AUTH_API}/login`,
  `${AUTH_API}/register`,
  `${AUTH_API}/me`,
  `${AUTH_API}/logout`,
]);

// Interceptor: passa por todas as chamadas HTTP do app, como um filtro.
// Se a API responder 401 (sessão expirou, foi encerrada em outro lugar ou o
// cookie sumiu), o app esquece quem estava logado e volta pro login, em vez
// de cada tela mostrar um erro.
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !EXPECTED_401.has(request.url) &&
        !request.url.startsWith(PANEL_API) // a sessão do painel é outra
      ) {
        auth.user.set(null);
        router.navigateByUrl('/login');
      }
      return throwError(() => error);
    }),
  );
};
