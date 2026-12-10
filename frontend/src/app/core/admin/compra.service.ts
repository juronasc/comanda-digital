import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { params, SILENCIOSO } from '../../shared/http-utils';
import { Compra, CompraRequest, Page, RecebimentoRequest, StatusCompra } from '../models';

@Injectable({ providedIn: 'root' })
export class CompraService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/admin/compras`;

  listar(f: { page?: number; size?: number; status?: StatusCompra | null; fornecedorId?: number | null }) {
    return this.http.get<Page<Compra>>(this.url, { params: params({ sort: 'createdAt,desc', ...f }) });
  }
  buscar(id: number) { return this.http.get<Compra>(`${this.url}/${id}`); }
  criar(c: CompraRequest) { return this.http.post<Compra>(this.url, c); }
  atualizar(id: number, c: CompraRequest) { return this.http.put<Compra>(`${this.url}/${id}`, c); }
  enviar(id: number) { return this.http.patch<Compra>(`${this.url}/${id}/enviar`, null); }
  receber(id: number, r: RecebimentoRequest) { return this.http.post<Compra>(`${this.url}/${id}/receber`, r); }
  cancelar(id: number) { return this.http.delete<Compra>(`${this.url}/${id}`); }
}
