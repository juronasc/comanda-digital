import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Perfil, TokenResponse, Usuario } from '../models';

const CHAVE_TOKEN = 'cd_token';
const CHAVE_USUARIO = 'cd_usuario';

/**
 * Login, cadastro e sessão (RF-004, RF-005, RF-038).
 * O token JWT fica no localStorage; o interceptor coloca ele no header de toda requisição.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private url = `${environment.apiUrl}/auth`;

  private _usuario = signal<Usuario | null>(this.lerSessao());
  readonly usuario = this._usuario.asReadonly();
  readonly logado = computed(() => this._usuario() !== null);
  readonly perfil = computed(() => this._usuario()?.perfil ?? null);
  readonly isCliente = computed(() => this.perfil() === 'CLIENTE');
  readonly isEquipe = computed(() => this.logado() && this.perfil() !== 'CLIENTE');

  login(email: string, senha: string): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${this.url}/login`, { email, senha }).pipe(tap((r) => this.salvar(r)));
  }

  cadastrar(dados: { nome: string; email: string; senha: string; telefone: string; endereco: string }): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${this.url}/register`, dados).pipe(tap((r) => this.salvar(r)));
  }

  logout(redirecionar = true) {
    localStorage.removeItem(CHAVE_TOKEN);
    localStorage.removeItem(CHAVE_USUARIO);
    this._usuario.set(null);
    if (redirecionar) this.router.navigateByUrl('/');
  }

  get token(): string | null {
    return localStorage.getItem(CHAVE_TOKEN);
  }

  temPerfil(...perfis: Perfil[]): boolean {
    const p = this.perfil();
    return p !== null && perfis.includes(p);
  }

  /** Rota inicial de cada perfil depois do login. */
  rotaInicial(): string {
    switch (this.perfil()) {
      case 'CLIENTE': return '/';
      case 'COZINHEIRO': return '/admin/cozinha';
      case null: return '/login';
      default: return '/admin/dashboard';
    }
  }

  private salvar(r: TokenResponse) {
    localStorage.setItem(CHAVE_TOKEN, r.token);
    localStorage.setItem(CHAVE_USUARIO, JSON.stringify(r.usuario));
    this._usuario.set(r.usuario);
  }

  /** Recupera a sessão salva, descartando tokens expirados (o JWT expira em 8h - RNF02). */
  private lerSessao(): Usuario | null {
    const token = localStorage.getItem(CHAVE_TOKEN);
    const usuario = localStorage.getItem(CHAVE_USUARIO);
    if (!token || !usuario) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        localStorage.removeItem(CHAVE_TOKEN);
        localStorage.removeItem(CHAVE_USUARIO);
        return null;
      }
      return JSON.parse(usuario) as Usuario;
    } catch {
      return null;
    }
  }
}
