import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { params, SILENCIOSO } from '../../shared/http-utils';
import { Page, Perfil, Usuario, UsuarioRequest } from '../models';

/** Usuários internos - só ADMIN (RF-041). */
@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/admin/usuarios`;

  listar(f: { page?: number; size?: number; perfil?: Perfil | null; busca?: string }) {
    return this.http.get<Page<Usuario>>(this.url, { params: params({ sort: 'nome', ...f }) });
  }
  criar(u: UsuarioRequest) { return this.http.post<Usuario>(this.url, u); }
  atualizar(id: number, u: UsuarioRequest) { return this.http.put<Usuario>(`${this.url}/${id}`, u); }
  desativar(id: number) { return this.http.delete<void>(`${this.url}/${id}`); }
}
