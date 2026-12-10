import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { params, SILENCIOSO } from '../../shared/http-utils';
import { MotivoMov, Movimentacao, MovimentacaoRequest, Page, Saldo, TipoMov } from '../models';

@Injectable({ providedIn: 'root' })
export class EstoqueService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/admin/estoque`;

  saldo(page = 0, size = 20, busca = '') { return this.http.get<Page<Saldo>>(`${this.url}/saldo`, { params: params({ page, size, busca, sort: 'nome' }) }); }
  alertas(page = 0, size = 20, silencioso = false) {
    return this.http.get<Page<Saldo>>(`${this.url}/alertas`, { params: params({ page, size }), context: new HttpContext().set(SILENCIOSO, silencioso) });
  }
  registrar(m: MovimentacaoRequest) { return this.http.post<Movimentacao>(`${this.url}/movimentacao`, m); }
  movimentacoes(f: { page?: number; size?: number; ingredienteId?: number | null; tipo?: TipoMov | null; motivo?: MotivoMov | null }) {
    return this.http.get<Page<Movimentacao>>(`${this.url}/movimentacoes`, { params: params({ sort: 'createdAt,desc', ...f }) });
  }
}
