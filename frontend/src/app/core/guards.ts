import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Perfil } from './models';
import { AuthService } from './services/auth.service';

/** RF-043: AuthGuard - está logado? Se não, vai para o login e volta depois. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.logado()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/**
 * RF-043: RoleGuard - tem o perfil exigido em data.perfis?
 * Cliente não entra no admin; cozinheiro não entra em fornecedores, etc.
 */
export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const perfis = (route.data['perfis'] as Perfil[] | undefined) ?? [];
  if (!perfis.length || auth.temPerfil(...perfis)) return true;
  return router.createUrlTree([auth.rotaInicial()]);
};
