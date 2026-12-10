import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { params, SILENCIOSO } from '../../shared/http-utils';
import { Categoria, Page, Status } from '../models';

@Injectable({ providedIn: 'root' })
export class CategoriaService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/admin/categorias`;

  listar(page = 0, size = 20, status?: Status | null) {
    return this.http.get<Page<Categoria>>(this.url, { params: params({ page, size, status, sort: 'ordem' }) });
  }
  criar(c: Partial<Categoria>) { return this.http.post<Categoria>(this.url, c); }
  atualizar(id: number, c: Partial<Categoria>) { return this.http.put<Categoria>(`${this.url}/${id}`, c); }
  desativar(id: number) { return this.http.delete<void>(`${this.url}/${id}`); }
}
