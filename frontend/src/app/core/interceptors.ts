import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, throwError } from 'rxjs';
import { AuthService } from './services/auth.service';
import { LoadingService } from './services/loading.service';
import { ToastService } from './services/toast.service';
import { SILENCIOSO } from '../shared/http-utils';

/**
 * RF-042: coloca "Authorization: Bearer <token>" em toda requisição.
 * Se o backend responder 401 (token expirado/inválido), encerra a sessão e manda para o login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  const token = auth.token;
  const ehLogin = req.url.includes('/auth/login') || req.url.includes('/auth/register');
  const requisicao = token && !ehLogin ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(requisicao).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !ehLogin) {
        auth.logout(false);
        toast.info('Sua sessão expirou. Entre novamente.');
        router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      }
      return throwError(() => err);
    }),
  );
};

/** RNF10: acende a barra de carregamento global enquanto houver requisições. */
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(SILENCIOSO)) return next(req);
  const loading = inject(LoadingService);
  loading.inicio();
  return next(req).pipe(finalize(() => loading.fim()));
};
