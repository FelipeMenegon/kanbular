import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AUTH_API } from '../config/api.config';
import { AuthService } from '../services/auth.service';

// Interceptor: passa por todas as chamadas HTTP do app, como um filtro.
// Se a API responder 401 (sessão expirou ou o cookie sumiu), o app esquece
// quem estava logado e volta pro login, em vez de cada tela mostrar um erro.
// As rotas de /api/auth ficam de fora: lá o 401 é esperado (senha errada, /me
// sem sessão) e quem chamou já trata.
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !request.url.startsWith(AUTH_API)
      ) {
        auth.user.set(null);
        router.navigateByUrl('/login');
      }
      return throwError(() => error);
    }),
  );
};
