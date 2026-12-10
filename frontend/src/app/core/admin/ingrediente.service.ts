import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { params, SILENCIOSO } from '../../shared/http-utils';
import { Ingrediente, IngredienteRequest, Page, PrecoHistorico, Status } from '../models';

@Injectable({ providedIn: 'root' })
export class IngredienteService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/admin/ingredientes`;

  listar(f: { page?: number; size?: number; status?: Status | null; busca?: string }) {
    return this.http.get<Page<Ingrediente>>(this.url, { params: params({ sort: 'nome', ...f }) });
  }
  /** Lista para selects (até 500 ativos). */
  ativos() { return this.listar({ size: 500, status: 'ATIVO' }); }
  criar(i: IngredienteRequest) { return this.http.post<Ingrediente>(this.url, i); }
  atualizar(id: number, i: IngredienteRequest) { return this.http.put<Ingrediente>(`${this.url}/${id}`, i); }
  desativar(id: number) { return this.http.delete<void>(`${this.url}/${id}`); }
  historicoPrecos(id: number) { return this.http.get<Page<PrecoHistorico>>(`${this.url}/${id}/historico-precos`, { params: params({ size: 500 }) }); }
}
